import { describe, expect, it } from "vitest";
import {
  makeOauthCookieOptions,
  makeRefreshCookieOptions,
} from "../../modules/auth/auth.constant.js";
import { makeAuthClient } from "../../lib/auth.google.js";
import {
  createRefreshToken,
  createStateToken,
} from "../../modules/auth/createTokens.js";

describe("createTokens", () => {
  it("createRefreshToken returns a unique 32-byte base64url string", () => {
    const first = createRefreshToken();
    const second = createRefreshToken();

    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(first).not.toBe(second);
  });

  it("createStateToken returns a unique 16-byte hex string", () => {
    const first = createStateToken();
    const second = createStateToken();

    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(second).toMatch(/^[0-9a-f]{32}$/);
    expect(first).not.toBe(second);
  });
});

describe("cookie options", () => {
  it("makeRefreshCookieOptions scopes cookie to /api/auth and toggles secure by NODE_ENV", () => {
    expect(makeRefreshCookieOptions("development")).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/api/auth",
    });
    expect(makeRefreshCookieOptions("test")).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/api/auth",
    });
    expect(makeRefreshCookieOptions("production")).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/auth",
    });
  });

  it("makeOauthCookieOptions scopes cookie to /api/auth/google and toggles secure by NODE_ENV", () => {
    expect(makeOauthCookieOptions("development")).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/api/auth/google",
    });
    expect(makeOauthCookieOptions("test")).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/api/auth/google",
    });
    expect(makeOauthCookieOptions("production")).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/auth/google",
    });
  });
});

describe("makeAuthClient", () => {
  it("configures Google OAuth2Client with the callback redirect URI", () => {
    const { googleAuthClient } = makeAuthClient({
      GOOGLE_CLIENT_ID: "client-id",
      GOOGLE_CLIENT_SECRET: "client-secret",
      BASE_API_URL: "https://api.example.com",
      path: "auth",
    });

    const url = new URL(
      googleAuthClient.generateAuthUrl({
        scope: ["openid"],
      }),
    );
    expect(url.searchParams.get("client_id")).toBe("client-id");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://api.example.com/api/auth/google/callback",
    );
  });
});
