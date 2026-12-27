import { createHash } from "node:crypto";
import {
  CodeChallengeMethod,
  type LoginTicket,
  type OAuth2Client,
  type TokenPayload,
} from "google-auth-library";
import jwt from "jsonwebtoken";
import { describe, expect, it, vi } from "vitest";
import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";
import {
  ACCESS_TOKEN_TTL_SEC,
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
} from "../../modules/auth/auth.constant.js";
import type { AuthRepository } from "../../modules/auth/auth.repository.js";
import { makeAuthService } from "../../modules/auth/auth.service.js";

const GOOGLE_CLIENT_ID = "test-google-client-id";
const JWT_SECRET = "test-jwt-secret-that-is-at-least-32-bytes-long";

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const makeUser = (overrides: Record<string, unknown> = {}) => ({
  id: "user-1",
  name: "Alice",
  email: "alice@example.com",
  avatarUrl: "https://example.com/avatar.png",
  isOnboarded: false,
  ...overrides,
});

const makePayload = (overrides: Partial<TokenPayload> = {}): TokenPayload => ({
  iss: "https://accounts.google.com",
  aud: GOOGLE_CLIENT_ID,
  sub: "google-sub-1",
  iat: 0,
  exp: 9_999_999_999,
  email: "alice@example.com",
  email_verified: true,
  name: "Alice",
  picture: "https://example.com/avatar.png",
  nonce: "expected-nonce",
  ...overrides,
});

const makeTicket = (payload: TokenPayload | undefined): LoginTicket =>
  ({ getPayload: () => payload }) as LoginTicket;

const makeDeps = () => {
  const repository = {
    createNewUser: vi.fn<AuthRepository["createNewUser"]>(),
    createNewSession: vi.fn<AuthRepository["createNewSession"]>(),
    rotateSession: vi.fn<AuthRepository["rotateSession"]>(),
    getMe: vi.fn<AuthRepository["getMe"]>(),
    revokeSessions: vi.fn<AuthRepository["revokeSessions"]>(),
    completeOnboarding: vi.fn<AuthRepository["completeOnboarding"]>(),
    deleteUser: vi.fn<AuthRepository["deleteUser"]>(),
  } satisfies AuthRepository;

  const googleAuthClient = {
    generateCodeVerifierAsync: vi.fn(),
    generateAuthUrl: vi.fn(),
    getToken: vi.fn(),
    verifyIdToken: vi.fn(),
  };

  const service = makeAuthService({
    repository,
    googleAuthClient: googleAuthClient as unknown as OAuth2Client,
    GOOGLE_CLIENT_ID,
    JWT_SECRET,
  });

  return { service, repository, googleAuthClient };
};

describe("auth service", () => {
  describe("redirectToGoogle", () => {
    it("generates PKCE, state, nonce, and passes them to Google generateAuthUrl", async () => {
      const { service, googleAuthClient } = makeDeps();
      googleAuthClient.generateCodeVerifierAsync.mockResolvedValue({
        codeVerifier: "verifier-1",
        codeChallenge: "challenge-1",
      });
      googleAuthClient.generateAuthUrl.mockReturnValue(
        "https://accounts.google.com/o/oauth2/v2/auth?mock=1",
      );

      const result = await service.redirectToGoogle();

      expect(result.url).toBe(
        "https://accounts.google.com/o/oauth2/v2/auth?mock=1",
      );
      expect(result.codeVerifier).toBe("verifier-1");
      expect(result.state).toMatch(/^[0-9a-f]{32}$/);
      expect(result.nonce).toMatch(/^[0-9a-f]{32}$/);
      expect(result.state).not.toBe(result.nonce);
      expect(googleAuthClient.generateAuthUrl).toHaveBeenCalledWith({
        scope: ["openid", "email", "profile"],
        state: result.state,
        nonce: result.nonce,
        code_challenge: "challenge-1",
        code_challenge_method: CodeChallengeMethod.S256,
      });
    });
    it("propagates errors from generateCodeVerifierAsync", async () => {
      const { service, googleAuthClient } = makeDeps();
      googleAuthClient.generateCodeVerifierAsync.mockRejectedValue(
        new Error("pkce failure"),
      );

      await expect(service.redirectToGoogle()).rejects.toThrow("pkce failure");
    });
  });

  describe("signupOrSignIn", () => {
    it("throws when Google token response is missing id_token", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({ tokens: {} });

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow(AuthError);

      expect(googleAuthClient.verifyIdToken).not.toHaveBeenCalled();
      expect(repository.createNewUser).not.toHaveBeenCalled();
    });

    it("throws when verified id token has an empty payload", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "id-token" },
      });
      googleAuthClient.verifyIdToken.mockResolvedValue(makeTicket(undefined));

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow(AuthError);

      expect(repository.createNewUser).not.toHaveBeenCalled();
    });

    it("throws on nonce mismatch or missing nonce", async () => {
      for (const nonce of ["wrong-nonce", undefined]) {
        const { service, googleAuthClient, repository } = makeDeps();
        googleAuthClient.getToken.mockResolvedValue({
          tokens: { id_token: "id-token" },
        });
        googleAuthClient.verifyIdToken.mockResolvedValue(
          makeTicket(makePayload({ nonce })),
        );

        await expect(
          service.signupOrSignIn({
            code: "auth-code",
            codeVerifier: "verifier-1",
            nonce: "expected-nonce",
          }),
        ).rejects.toThrow(AuthError);

        expect(repository.createNewUser).not.toHaveBeenCalled();
      }
    });

    it.each([
      { email: undefined, email_verified: true },
      { email: "", email_verified: true },
      { email: "   ", email_verified: true },
      { email: "alice@example.com", email_verified: false },
      { email: "alice@example.com", email_verified: undefined },
    ])("throws when email is missing, blank, or unverified: %j", async (overrides) => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "id-token" },
      });
      googleAuthClient.verifyIdToken.mockResolvedValue(
        makeTicket(makePayload(overrides)),
      );

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow(AuthError);

      expect(repository.createNewUser).not.toHaveBeenCalled();
    });

    it("propagates Google getToken errors without touching the repository", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockRejectedValue(new Error("invalid_grant"));

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow("invalid_grant");

      expect(googleAuthClient.verifyIdToken).not.toHaveBeenCalled();
      expect(repository.createNewUser).not.toHaveBeenCalled();
    });

    it("propagates verifyIdToken errors without touching the repository", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "id-token" },
      });
      googleAuthClient.verifyIdToken.mockRejectedValue(
        new Error("invalid signature"),
      );

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow("invalid signature");

      expect(repository.createNewUser).not.toHaveBeenCalled();
    });

    it("propagates createNewUser errors without creating a session", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "id-token" },
      });
      googleAuthClient.verifyIdToken.mockResolvedValue(
        makeTicket(makePayload()),
      );
      repository.createNewUser.mockRejectedValue(new Error("db write failed"));

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow("db write failed");

      expect(repository.createNewSession).not.toHaveBeenCalled();
    });

    it("propagates createNewSession errors", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "id-token" },
      });
      googleAuthClient.verifyIdToken.mockResolvedValue(
        makeTicket(makePayload()),
      );
      repository.createNewUser.mockResolvedValue(makeUser());
      repository.createNewSession.mockRejectedValue(
        new Error("session insert failed"),
      );

      await expect(
        service.signupOrSignIn({
          code: "auth-code",
          codeVerifier: "verifier-1",
          nonce: "expected-nonce",
        }),
      ).rejects.toThrow("session insert failed");
    });

    it("creates the user, stores only the hashed refresh token, and returns onboarding state", async () => {
      const { service, googleAuthClient, repository } = makeDeps();
      const payload = makePayload();
      const user = makeUser({ id: "user-42", isOnboarded: true });

      googleAuthClient.getToken.mockResolvedValue({
        tokens: { id_token: "google-id-token" },
      });
      googleAuthClient.verifyIdToken.mockResolvedValue(makeTicket(payload));
      repository.createNewUser.mockResolvedValue(user);
      repository.createNewSession.mockResolvedValue(undefined);

      const result = await service.signupOrSignIn({
        code: "auth-code",
        codeVerifier: "verifier-1",
        nonce: "expected-nonce",
      });

      expect(googleAuthClient.getToken).toHaveBeenCalledWith({
        code: "auth-code",
        codeVerifier: "verifier-1",
      });
      expect(googleAuthClient.verifyIdToken).toHaveBeenCalledWith({
        idToken: "google-id-token",
        audience: GOOGLE_CLIENT_ID,
      });
      expect(repository.createNewUser).toHaveBeenCalledWith(payload);
      expect(result.isOnboarded).toBe(true);
      expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(repository.createNewSession).toHaveBeenCalledWith({
        userId: "user-42",
        refreshTokenHash: sha256(result.refreshToken),
      });
    });
  });

  describe("refreshToken", () => {
    it("rotates the hashed token and signs a properly scoped access token", async () => {
      const { service, repository } = makeDeps();
      repository.rotateSession.mockResolvedValue("user-99");

      const result = await service.refreshToken("old-raw-token");

      expect(result.newRefreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(result.newRefreshToken).not.toBe("old-raw-token");
      expect(repository.rotateSession).toHaveBeenCalledWith({
        refreshTokenHash: sha256("old-raw-token"),
        newRefreshTokenHash: sha256(result.newRefreshToken),
      });

      const decoded = jwt.verify(result.accessToken, JWT_SECRET, {
        algorithms: [JWT_ALGORITHM],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
      expect(decoded).toMatchObject({
        sub: "user-99",
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
      });
      if (typeof decoded === "string") {
        throw new Error("expected object JWT payload");
      }
      expect(decoded.exp! - decoded.iat!).toBe(ACCESS_TOKEN_TTL_SEC);
    });

    it("propagates rotation errors from the repository", async () => {
      const { service, repository } = makeDeps();
      repository.rotateSession.mockRejectedValue(new UnauthenticatedError());

      await expect(service.refreshToken("bad-token")).rejects.toThrow(
        UnauthenticatedError,
      );
    });
  });

  describe("logout", () => {
    it("hashes the refresh token before revoking sessions", async () => {
      const { service, repository } = makeDeps();
      repository.revokeSessions.mockResolvedValue(undefined);

      await expect(service.logout("raw-refresh")).resolves.toBeUndefined();
      expect(repository.revokeSessions).toHaveBeenCalledWith(
        sha256("raw-refresh"),
      );
    });

    it("propagates revoke errors from the repository", async () => {
      const { service, repository } = makeDeps();
      repository.revokeSessions.mockRejectedValue(new Error("db down"));

      await expect(service.logout("raw-refresh")).rejects.toThrow("db down");
    });
  });

  describe("user operations", () => {
    it("getMe delegates to repository.getMe", async () => {
      const { service, repository } = makeDeps();
      const user = makeUser();
      repository.getMe.mockResolvedValue(user);

      await expect(service.getMe("user-1")).resolves.toBe(user);
      expect(repository.getMe).toHaveBeenCalledWith("user-1");
    });

    it("completeOnboarding delegates to repository.completeOnboarding", async () => {
      const { service, repository } = makeDeps();
      const user = makeUser({ isOnboarded: true });
      repository.completeOnboarding.mockResolvedValue(user);

      await expect(service.completeOnboarding("user-1")).resolves.toBe(user);
      expect(repository.completeOnboarding).toHaveBeenCalledWith("user-1");
    });

    it("deleteAccount delegates to repository.deleteUser", async () => {
      const { service, repository } = makeDeps();
      repository.deleteUser.mockResolvedValue({ id: "user-1" });

      await expect(service.deleteAccount("user-1")).resolves.toEqual({
        id: "user-1",
      });
      expect(repository.deleteUser).toHaveBeenCalledWith("user-1");
    });
  });
});
