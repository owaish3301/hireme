import type { CookieOptions, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { UnauthenticatedError } from "../../error/auth.error.js";
import { NotFoundError } from "../../error/client.error.js";
import {
  OAUTH_COOKIES,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_MS,
} from "../../modules/auth/auth.constant.js";
import { makeAuthHandler } from "../../modules/auth/auth.handler.js";
import type { AuthService } from "../../modules/auth/auth.service.js";

const FRONTEND_URL = "http://localhost:5173";
const oauthCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: false,
  sameSite: "lax",
  path: "/api/auth/google",
};
const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: false,
  sameSite: "lax",
  path: "/api/auth",
};

const makeDeps = () => {
  const service = {
    redirectToGoogle: vi.fn<AuthService["redirectToGoogle"]>(),
    signupOrSignIn: vi.fn<AuthService["signupOrSignIn"]>(),
    refreshToken: vi.fn<AuthService["refreshToken"]>(),
    logout: vi.fn<AuthService["logout"]>(),
    getMe: vi.fn<AuthService["getMe"]>(),
    completeOnboarding: vi.fn<AuthService["completeOnboarding"]>(),
    deleteAccount: vi.fn<AuthService["deleteAccount"]>(),
  } satisfies AuthService;

  const handler = makeAuthHandler({
    service,
    FRONTEND_URL,
    oauthCookieOptions,
    refreshCookieOptions,
  });

  const res = {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    redirect: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
  };
  res.cookie.mockReturnValue(res);
  res.clearCookie.mockReturnValue(res);
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);

  const log = { error: vi.fn() };

  return {
    service,
    handler,
    res: res as unknown as Response & typeof res,
    log,
  };
};

const makeReq = (
  overrides: {
    query?: Record<string, unknown>;
    cookies?: Record<string, unknown>;
    userId?: string;
    log?: { error: ReturnType<typeof vi.fn> };
  } = {},
) =>
  ({
    query: {},
    cookies: {},
    ...overrides,
  }) as unknown as Request;

describe("auth handler", () => {
  describe("handleRedirectToGoogle", () => {
    it("sets OAuth cookies and redirects to Google", async () => {
      const { service, handler, res } = makeDeps();
      service.redirectToGoogle.mockResolvedValue({
        url: "https://accounts.google.com/auth",
        state: "state-1",
        nonce: "nonce-1",
        codeVerifier: "verifier-1",
      });

      await handler.handleRedirectToGoogle(makeReq(), res);

      const expectedOpts = { ...oauthCookieOptions, maxAge: 10 * 60 * 1000 };
      expect(res.cookie).toHaveBeenCalledWith(
        OAUTH_COOKIES.state,
        "state-1",
        expectedOpts,
      );
      expect(res.cookie).toHaveBeenCalledWith(
        OAUTH_COOKIES.nonce,
        "nonce-1",
        expectedOpts,
      );
      expect(res.cookie).toHaveBeenCalledWith(
        OAUTH_COOKIES.codeVerifier,
        "verifier-1",
        expectedOpts,
      );
      expect(res.redirect).toHaveBeenCalledWith(
        "https://accounts.google.com/auth",
      );
    });

    it("propagates errors without setting cookies or redirecting", async () => {
      const { service, handler, res } = makeDeps();
      service.redirectToGoogle.mockRejectedValue(new Error("oauth down"));

      await expect(
        handler.handleRedirectToGoogle(makeReq(), res),
      ).rejects.toThrow("oauth down");
      expect(res.cookie).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
    });
  });

  describe("handleGoogleCallback", () => {
    const validCookies = {
      [OAUTH_COOKIES.state]: "state-1",
      [OAUTH_COOKIES.nonce]: "nonce-1",
      [OAUTH_COOKIES.codeVerifier]: "verifier-1",
    };

    const expectOAuthCookiesCleared = (res: ReturnType<typeof makeDeps>["res"]) => {
      for (const name of Object.values(OAUTH_COOKIES)) {
        expect(res.clearCookie).toHaveBeenCalledWith(name, oauthCookieOptions);
      }
    };

    it.each([
      [{}, validCookies],
      [{ code: "", state: "state-1" }, validCookies],
      [{ code: "code-1" }, validCookies],
      [{ code: ["code-1"], state: "state-1" }, validCookies],
      [{ code: "code-1", state: "wrong-state" }, validCookies],
      [{ code: "code-1", state: "state-1" }, {}],
      [
        { code: "code-1", state: "state-1" },
        { ...validCookies, [OAUTH_COOKIES.nonce]: "" },
      ],
      [
        { code: "code-1", state: "state-1" },
        { ...validCookies, [OAUTH_COOKIES.codeVerifier]: undefined },
      ],
      [{ error: "access_denied" }, validCookies],
      [{ code: "code-1", state: ["state-1", "state-2"] }, validCookies],
      [
        { code: "   ", state: "state-1" },
        validCookies,
      ],
      [
        { code: "code-1", state: "   " },
        { ...validCookies, [OAUTH_COOKIES.state]: "   " },
      ],
      [
        { code: "code-1", state: "state-1" },
        { ...validCookies, [OAUTH_COOKIES.state]: "" },
      ],
    ])(
      "clears OAuth cookies and redirects with login_failed for invalid params/cookies: %j",
      async (query, cookies) => {
        const { service, handler, res, log } = makeDeps();

        await handler.handleGoogleCallback(makeReq({ query, cookies, log }), res);

        expectOAuthCookiesCleared(res);
        expect(service.signupOrSignIn).not.toHaveBeenCalled();
        expect(res.cookie).not.toHaveBeenCalled();
        expect(res.redirect).toHaveBeenCalledWith(
          `${FRONTEND_URL}/login?error=login_failed`,
        );
      },
    );

    it("redirects new users to /?onboard and sets the refresh cookie", async () => {
      const { service, handler, res, log } = makeDeps();
      service.signupOrSignIn.mockResolvedValue({
        refreshToken: "refresh-1",
        isOnboarded: false,
      });

      await handler.handleGoogleCallback(
        makeReq({
          query: { code: "code-1", state: "state-1" },
          cookies: validCookies,
          log,
        }),
        res,
      );

      expectOAuthCookiesCleared(res);
      expect(service.signupOrSignIn).toHaveBeenCalledWith({
        code: "code-1",
        codeVerifier: "verifier-1",
        nonce: "nonce-1",
      });
      expect(res.cookie).toHaveBeenCalledWith(REFRESH_COOKIE_NAME, "refresh-1", {
        maxAge: REFRESH_TOKEN_TTL_MS,
        ...refreshCookieOptions,
      });
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/?onboard`);
    });

    it("redirects onboarded users to /", async () => {
      const { service, handler, res, log } = makeDeps();
      service.signupOrSignIn.mockResolvedValue({
        refreshToken: "refresh-1",
        isOnboarded: true,
      });

      await handler.handleGoogleCallback(
        makeReq({
          query: { code: "code-1", state: "state-1" },
          cookies: validCookies,
          log,
        }),
        res,
      );

      expectOAuthCookiesCleared(res);
      expect(res.redirect).toHaveBeenCalledWith(`${FRONTEND_URL}/`);
    });

    it("logs errors, clears OAuth cookies, and redirects with login_failed when signupOrSignIn throws", async () => {
      const { service, handler, res, log } = makeDeps();
      const err = new Error("google failure");
      service.signupOrSignIn.mockRejectedValue(err);

      await handler.handleGoogleCallback(
        makeReq({
          query: { code: "code-1", state: "state-1" },
          cookies: validCookies,
          log,
        }),
        res,
      );

      expectOAuthCookiesCleared(res);
      expect(log.error).toHaveBeenCalledWith({ err }, "google signin failed");
      expect(res.cookie).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        `${FRONTEND_URL}/login?error=login_failed`,
      );
    });
  });

  describe("handleRefreshToken", () => {
    it.each([[{}], [{ [REFRESH_COOKIE_NAME]: "" }], [{ [REFRESH_COOKIE_NAME]: 123 }]])(
      "throws UnauthenticatedError when refresh cookie is missing or invalid: %j",
      async (cookies) => {
        const { service, handler, res } = makeDeps();

        await expect(
          handler.handleRefreshToken(makeReq({ cookies }), res),
        ).rejects.toThrow(UnauthenticatedError);
        expect(service.refreshToken).not.toHaveBeenCalled();
      },
    );

    it("rotates the refresh cookie and returns the new accessToken", async () => {
      const { service, handler, res } = makeDeps();
      service.refreshToken.mockResolvedValue({
        newRefreshToken: "new-refresh",
        accessToken: "new-access",
      });

      await handler.handleRefreshToken(
        makeReq({ cookies: { [REFRESH_COOKIE_NAME]: "old-refresh" } }),
        res,
      );

      expect(service.refreshToken).toHaveBeenCalledWith("old-refresh");
      expect(res.cookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        "new-refresh",
        { maxAge: REFRESH_TOKEN_TTL_MS, ...refreshCookieOptions },
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Success",
        data: { accessToken: "new-access" },
        success: true,
        meta: undefined,
      });
    });

    it("propagates service errors without setting a new refresh cookie", async () => {
      const { service, handler, res } = makeDeps();
      service.refreshToken.mockRejectedValue(new UnauthenticatedError());

      await expect(
        handler.handleRefreshToken(
          makeReq({ cookies: { [REFRESH_COOKIE_NAME]: "stale-refresh" } }),
          res,
        ),
      ).rejects.toThrow(UnauthenticatedError);
      expect(res.cookie).not.toHaveBeenCalled();
    });
  });

  describe("handleGetMe", () => {
    it("throws UnauthenticatedError when req.userId is missing", async () => {
      const { handler, res } = makeDeps();
      await expect(handler.handleGetMe(makeReq(), res)).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it("throws NotFoundError when user does not exist", async () => {
      const { service, handler, res } = makeDeps();
      service.getMe.mockResolvedValue(null);

      await expect(
        handler.handleGetMe(makeReq({ userId: "missing" }), res),
      ).rejects.toThrow(NotFoundError);
    });

    it("returns the user profile on success", async () => {
      const { service, handler, res } = makeDeps();
      const user = {
        id: "user-1",
        email: "alice@example.com",
        name: "Alice",
        avatarUrl: null,
        isOnboarded: false,
      };
      service.getMe.mockResolvedValue(user);

      await handler.handleGetMe(makeReq({ userId: "user-1" }), res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Success",
        data: { user },
        success: true,
        meta: undefined,
      });
    });
  });

  describe("handleLogout", () => {
    it("revokes session when refresh cookie exists and clears cookie", async () => {
      const { service, handler, res } = makeDeps();
      service.logout.mockResolvedValue(undefined);

      await handler.handleLogout(
        makeReq({ cookies: { [REFRESH_COOKIE_NAME]: "refresh-1" } }),
        res,
      );

      expect(service.logout).toHaveBeenCalledWith("refresh-1");
      expect(res.clearCookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        refreshCookieOptions,
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Success",
        data: {},
        success: true,
        meta: undefined,
      });
    });

    it("clears cookie without calling service.logout when cookie is missing", async () => {
      const { service, handler, res } = makeDeps();

      await handler.handleLogout(makeReq(), res);

      expect(service.logout).not.toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        refreshCookieOptions,
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe("handleCompleteOnboarding", () => {
    it("throws UnauthenticatedError when req.userId is missing", async () => {
      const { handler, res } = makeDeps();
      await expect(
        handler.handleCompleteOnboarding(makeReq(), res),
      ).rejects.toThrow(UnauthenticatedError);
    });

    it("throws NotFoundError when user does not exist", async () => {
      const { service, handler, res } = makeDeps();
      service.completeOnboarding.mockResolvedValue(null);

      await expect(
        handler.handleCompleteOnboarding(makeReq({ userId: "missing" }), res),
      ).rejects.toThrow(NotFoundError);
    });

    it("returns the updated user with onboarding completed message", async () => {
      const { service, handler, res } = makeDeps();
      const user = {
        id: "user-1",
        email: "alice@example.com",
        name: "Alice",
        avatarUrl: null,
        isOnboarded: true,
      };
      service.completeOnboarding.mockResolvedValue(user);

      await handler.handleCompleteOnboarding(
        makeReq({ userId: "user-1" }),
        res,
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "onboarding completed",
        data: { user },
        success: true,
        meta: undefined,
      });
    });
  });

  describe("handleDeleteAccount", () => {
    it("throws UnauthenticatedError when req.userId is missing", async () => {
      const { handler, res } = makeDeps();
      await expect(handler.handleDeleteAccount(makeReq(), res)).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it("throws NotFoundError when user does not exist", async () => {
      const { service, handler, res } = makeDeps();
      service.deleteAccount.mockResolvedValue(null);

      await expect(
        handler.handleDeleteAccount(makeReq({ userId: "missing" }), res),
      ).rejects.toThrow(NotFoundError);
      expect(res.clearCookie).not.toHaveBeenCalled();
    });

    it("clears the refresh cookie and returns account deleted message", async () => {
      const { service, handler, res } = makeDeps();
      service.deleteAccount.mockResolvedValue({ id: "user-1" });

      await handler.handleDeleteAccount(makeReq({ userId: "user-1" }), res);

      expect(res.clearCookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        refreshCookieOptions,
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "account deleted",
        data: {},
        success: true,
        meta: undefined,
      });
    });
  });
});
