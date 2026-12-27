import { createHash } from "node:crypto";
import type {
  LoginTicket,
  OAuth2Client,
  TokenPayload,
} from "google-auth-library";
import jwt from "jsonwebtoken";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
  OAUTH_COOKIES,
  REFRESH_COOKIE_NAME,
  REFRESH_REUSE_GRACE_MS,
} from "../../modules/auth/auth.constant.js";
import type { AuthClient } from "../../lib/auth.google.js";
import type { DB } from "../../prisma/db.js";
import {
  makeTestApp,
  makeTestConfig,
  makeTestDb,
  resetDb,
} from "../setup/helpers.js";
import { UNREACHABLE_DATABASE_URL } from "../setup/testEnv.js";

const config = makeTestConfig();
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const makeGooglePayload = (
  overrides: Partial<TokenPayload> = {},
): TokenPayload => ({
  iss: "https://accounts.google.com",
  aud: config.GOOGLE_CLIENT_ID,
  sub: "google-sub-1",
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 3600,
  email: "alice@example.com",
  email_verified: true,
  name: "Alice",
  picture: "https://example.com/alice.png",
  ...overrides,
});

const makeFakeGoogle = () => {
  const state = {
    codeVerifier: "fake-code-verifier",
    codeChallenge: "fake-code-challenge",
  };
  const getToken = vi.fn().mockResolvedValue({
    tokens: { id_token: "fake-id-token" },
  });
  const verifyIdToken = vi.fn();

  const googleAuthClient = {
    generateCodeVerifierAsync: vi.fn().mockResolvedValue(state),
    generateAuthUrl: vi.fn((opts: Record<string, unknown>) => {
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      for (const [key, value] of Object.entries(opts)) {
        url.searchParams.set(
          key,
          Array.isArray(value) ? value.join(" ") : String(value),
        );
      }
      return url.toString();
    }),
    getToken,
    verifyIdToken,
  };

  return {
    external: {
      googleAuthClient: googleAuthClient as unknown as OAuth2Client,
    } satisfies AuthClient,
    mocks: {
      generateCodeVerifierAsync: googleAuthClient.generateCodeVerifierAsync,
      generateAuthUrl: googleAuthClient.generateAuthUrl,
      getToken,
      verifyIdToken,
    },
  };
};

const getSetCookies = (res: request.Response): string[] => {
  const header = res.headers["set-cookie"];
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
};

const parseCookieValue = (cookies: string[], name: string): string | undefined => {
  const prefix = `${name}=`;
  const match = cookies.find((c) => c.startsWith(prefix));
  if (!match) return undefined;
  const raw = match.slice(prefix.length).split(";")[0];
  return raw === undefined ? undefined : decodeURIComponent(raw);
};

const findCookieHeader = (cookies: string[], name: string): string | undefined =>
  cookies.find((c) => c.startsWith(`${name}=`));

const toCookieHeader = (entries: Record<string, string>) =>
  Object.entries(entries)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");

const expectOAuthCookiesCleared = (setCookies: string[]) => {
  for (const name of Object.values(OAUTH_COOKIES)) {
    const header = findCookieHeader(setCookies, name);
    expect(header, `expected ${name} to be cleared`).toBeDefined();
    expect(header).toMatch(new RegExp(`^${name}=;`));
    expect(header).toContain("Path=/api/auth/google");
  }
};

const loginWithGoogle = async (
  app: ReturnType<typeof makeTestApp>,
  fakeGoogle: ReturnType<typeof makeFakeGoogle>,
  payloadOverrides: Partial<TokenPayload> = {},
) => {
  const startRes = await request(app).get("/api/auth/google").expect(302);
  const startCookies = getSetCookies(startRes);
  const state = parseCookieValue(startCookies, OAUTH_COOKIES.state)!;
  const nonce = parseCookieValue(startCookies, OAUTH_COOKIES.nonce)!;
  const codeVerifier = parseCookieValue(
    startCookies,
    OAUTH_COOKIES.codeVerifier,
  )!;

  fakeGoogle.mocks.verifyIdToken.mockResolvedValueOnce({
    getPayload: () => makeGooglePayload({ nonce, ...payloadOverrides }),
  } as LoginTicket);

  const callbackRes = await request(app)
    .get("/api/auth/google/callback")
    .query({ code: "google-auth-code", state })
    .set(
      "Cookie",
      toCookieHeader({
        [OAUTH_COOKIES.state]: state,
        [OAUTH_COOKIES.nonce]: nonce,
        [OAUTH_COOKIES.codeVerifier]: codeVerifier,
      }),
    )
    .expect(302);

  const callbackCookies = getSetCookies(callbackRes);
  const refreshToken = parseCookieValue(callbackCookies, REFRESH_COOKIE_NAME);
  return { callbackRes, callbackCookies, refreshToken };
};

let db: DB;

beforeAll(() => {
  db = makeTestDb();
});

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await db.close();
});

describe("GET /api/auth/google", () => {
  it("redirects to Google with PKCE, state, and nonce and sets scoped OAuth cookies", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app).get("/api/auth/google").expect(302);
    const location = new URL(res.headers.location as string);
    const setCookies = getSetCookies(res);

    const state = parseCookieValue(setCookies, OAUTH_COOKIES.state);
    const nonce = parseCookieValue(setCookies, OAUTH_COOKIES.nonce);
    const codeVerifier = parseCookieValue(
      setCookies,
      OAUTH_COOKIES.codeVerifier,
    );

    expect(state).toMatch(/^[0-9a-f]{32}$/);
    expect(nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(codeVerifier).toBe("fake-code-verifier");

    expect(location.origin).toBe("https://accounts.google.com");
    expect(location.searchParams.get("scope")).toBe("openid email profile");
    expect(location.searchParams.get("state")).toBe(state);
    expect(location.searchParams.get("nonce")).toBe(nonce);
    expect(location.searchParams.get("code_challenge")).toBe(
      "fake-code-challenge",
    );
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");

    for (const name of Object.values(OAUTH_COOKIES)) {
      const header = findCookieHeader(setCookies, name)!;
      expect(header).toContain("HttpOnly");
      expect(header).toContain("SameSite=Lax");
      expect(header).toContain("Path=/api/auth/google");
      expect(header).toContain("Max-Age=600");
      expect(header).not.toContain("Secure");
    }
  });

  it("marks OAuth cookies Secure in production", async () => {
    const fakeGoogle = makeFakeGoogle();
    const prodConfig = makeTestConfig({ NODE_ENV: "production" });
    const app = makeTestApp({
      db,
      config: prodConfig,
      fakes: { googleAuth: fakeGoogle.external },
    });

    const res = await request(app).get("/api/auth/google").expect(302);
    const setCookies = getSetCookies(res);
    for (const name of Object.values(OAUTH_COOKIES)) {
      expect(findCookieHeader(setCookies, name)).toContain("Secure");
    }
  });
});

describe("GET /api/auth/google/callback", () => {
  it("signs up a new user, stores hashed session token, sets refresh cookie, and redirects to /?onboard", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const { callbackRes, callbackCookies, refreshToken } =
      await loginWithGoogle(app, fakeGoogle);

    expect(callbackRes.headers.location).toBe(`${config.FRONTEND_URL}/?onboard`);
    expectOAuthCookiesCleared(callbackCookies);
    expect(refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const refreshHeader = findCookieHeader(callbackCookies, REFRESH_COOKIE_NAME)!;
    expect(refreshHeader).toContain("HttpOnly");
    expect(refreshHeader).toContain("SameSite=Lax");
    expect(refreshHeader).toContain("Path=/api/auth");

    const user = await db.orm.public.User.first({ googleSub: "google-sub-1" });
    expect(user).not.toBeNull();
    expect(user!.email).toBe("alice@example.com");
    expect(user!.isOnboarded).toBe(false);

    const session = await db.orm.public.Session.first({
      refreshTokenHash: sha256(refreshToken!),
    });
    expect(session).not.toBeNull();
    expect(session!.userId).toBe(user!.id);
    expect(
      await db.orm.public.Session.first({ refreshTokenHash: refreshToken! }),
    ).toBeNull();
  });

  it("redirects an already-onboarded returning user to /", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const first = await loginWithGoogle(app, fakeGoogle);
    expect(first.callbackRes.headers.location).toBe(
      `${config.FRONTEND_URL}/?onboard`,
    );

    await db.orm.public.User.where({ googleSub: "google-sub-1" }).update({
      isOnboarded: true,
    });

    const second = await loginWithGoogle(app, fakeGoogle, {
      name: "Alice Updated",
    });
    expect(second.callbackRes.headers.location).toBe(`${config.FRONTEND_URL}/`);

    const users = await db.orm.public.User.where({
      googleSub: "google-sub-1",
    }).all();
    expect(users).toHaveLength(1);
    expect(users[0]!.name).toBe("Alice Updated");
  });

  it.each([
    ["missing code", { state: "s1" }, { [OAUTH_COOKIES.state]: "s1", [OAUTH_COOKIES.nonce]: "n1", [OAUTH_COOKIES.codeVerifier]: "v1" }],
    ["missing state", { code: "c1" }, { [OAUTH_COOKIES.state]: "s1", [OAUTH_COOKIES.nonce]: "n1", [OAUTH_COOKIES.codeVerifier]: "v1" }],
    ["missing oauth cookies", { code: "c1", state: "s1" }, {}],
    ["state mismatch", { code: "c1", state: "wrong" }, { [OAUTH_COOKIES.state]: "s1", [OAUTH_COOKIES.nonce]: "n1", [OAUTH_COOKIES.codeVerifier]: "v1" }],
  ])(
    "redirects to login_failed and clears OAuth cookies on %s",
    async (_label, query, cookies) => {
      const fakeGoogle = makeFakeGoogle();
      const app = makeTestApp({
        db,
        config,
        fakes: { googleAuth: fakeGoogle.external },
      });

      const req = request(app).get("/api/auth/google/callback").query(query);
      if (Object.keys(cookies).length > 0) {
        req.set("Cookie", toCookieHeader(cookies));
      }

      const res = await req.expect(302);
      const setCookies = getSetCookies(res);

      expect(res.headers.location).toBe(
        `${config.FRONTEND_URL}/login?error=login_failed`,
      );
      expectOAuthCookiesCleared(setCookies);
      expect(findCookieHeader(setCookies, REFRESH_COOKIE_NAME)).toBeUndefined();
      expect(fakeGoogle.mocks.getToken).not.toHaveBeenCalled();
      expect(await db.orm.public.User.all()).toHaveLength(0);
    },
  );

  it("redirects to login_failed when Google returns an unverified email", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const { callbackRes, callbackCookies, refreshToken } =
      await loginWithGoogle(app, fakeGoogle, { email_verified: false });

    expect(callbackRes.headers.location).toBe(
      `${config.FRONTEND_URL}/login?error=login_failed`,
    );
    expectOAuthCookiesCleared(callbackCookies);
    expect(refreshToken).toBeUndefined();
    expect(await db.orm.public.User.all()).toHaveLength(0);
    expect(await db.orm.public.Session.all()).toHaveLength(0);
  });

  it("redirects to login_failed when Google id_token nonce does not match", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const { callbackRes, callbackCookies, refreshToken } =
      await loginWithGoogle(app, fakeGoogle, { nonce: "different-nonce" });

    expect(callbackRes.headers.location).toBe(
      `${config.FRONTEND_URL}/login?error=login_failed`,
    );
    expectOAuthCookiesCleared(callbackCookies);
    expect(refreshToken).toBeUndefined();
    expect(await db.orm.public.User.all()).toHaveLength(0);
  });

  it("redirects to login_failed when Google token exchange rejects", async () => {
    const fakeGoogle = makeFakeGoogle();
    fakeGoogle.mocks.getToken.mockRejectedValueOnce(new Error("invalid_grant"));
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "bad-code", state: "s1" })
      .set(
        "Cookie",
        toCookieHeader({
          [OAUTH_COOKIES.state]: "s1",
          [OAUTH_COOKIES.nonce]: "n1",
          [OAUTH_COOKIES.codeVerifier]: "v1",
        }),
      )
      .expect(302);

    const setCookies = getSetCookies(res);
    expect(res.headers.location).toBe(
      `${config.FRONTEND_URL}/login?error=login_failed`,
    );
    expectOAuthCookiesCleared(setCookies);
    expect(findCookieHeader(setCookies, REFRESH_COOKIE_NAME)).toBeUndefined();
  });

  it("redirects to login_failed when Google token response omits id_token", async () => {
    const fakeGoogle = makeFakeGoogle();
    fakeGoogle.mocks.getToken.mockResolvedValueOnce({ tokens: {} });
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "c1", state: "s1" })
      .set(
        "Cookie",
        toCookieHeader({
          [OAUTH_COOKIES.state]: "s1",
          [OAUTH_COOKIES.nonce]: "n1",
          [OAUTH_COOKIES.codeVerifier]: "v1",
        }),
      )
      .expect(302);

    expect(res.headers.location).toBe(
      `${config.FRONTEND_URL}/login?error=login_failed`,
    );
    expect(findCookieHeader(getSetCookies(res), REFRESH_COOKIE_NAME)).toBeUndefined();
  });
});

describe("POST /api/auth/refresh", () => {
  it("returns 401 when refresh cookie is missing", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app).post("/api/auth/refresh").expect(401);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "AUTHENTICATION_ERROR" },
    });
  });

  it("returns 401 for an unknown refresh token", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: "unknown-token" }))
      .expect(401);
  });

  it("rotates the refresh token and returns a valid access token", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);
    const user = await db.orm.public.User.first({ googleSub: "google-sub-1" });

    const res = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);

    expect(res.body.success).toBe(true);
    const accessToken = res.body.data.accessToken as string;
    const decoded = jwt.verify(accessToken, config.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    expect(decoded).toMatchObject({ sub: user!.id });

    const newRefreshToken = parseCookieValue(
      getSetCookies(res),
      REFRESH_COOKIE_NAME,
    );
    expect(newRefreshToken).toBeDefined();
    expect(newRefreshToken).not.toBe(refreshToken);

    const oldSession = await db.orm.public.Session.first({
      refreshTokenHash: sha256(refreshToken!),
    });
    const newSession = await db.orm.public.Session.first({
      refreshTokenHash: sha256(newRefreshToken!),
    });
    expect(oldSession!.revokedAt).not.toBeNull();
    expect(oldSession!.replacedById).toBe(newSession!.id);
    expect(newSession!.revokedAt).toBeNull();
  });

  it("rejects reuse within the grace window without revoking the new session", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken: firstToken } = await loginWithGoogle(app, fakeGoogle);

    const firstRefresh = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: firstToken! }))
      .expect(200);
    const secondToken = parseCookieValue(
      getSetCookies(firstRefresh),
      REFRESH_COOKIE_NAME,
    )!;

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: firstToken! }))
      .expect(401);

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: secondToken }))
      .expect(200);
  });

  it("revokes the whole session family when a rotated token is reused after the grace window", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken: firstToken } = await loginWithGoogle(app, fakeGoogle);

    const firstRefresh = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: firstToken! }))
      .expect(200);
    const secondToken = parseCookieValue(
      getSetCookies(firstRefresh),
      REFRESH_COOKIE_NAME,
    )!;

    await db.orm.public.Session.where({
      refreshTokenHash: sha256(firstToken!),
    }).update({
      revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
    });

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: firstToken! }))
      .expect(401);

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: secondToken }))
      .expect(401);
  });
});

describe("GET /api/auth/me", () => {
  it("returns 401 without a valid access token", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    await request(app).get("/api/auth/me").expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid-token")
      .expect(401);
  });

  it("returns the authenticated user's profile", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);
    const accessToken = refreshRes.body.data.accessToken as string;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(meRes.body).toMatchObject({
      success: true,
      data: {
        user: {
          email: "alice@example.com",
          name: "Alice",
          avatarUrl: "https://example.com/alice.png",
          isOnboarded: false,
        },
      },
    });
  });

  it("returns 404 when the token belongs to a non-existent user", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const accessToken = jwt.sign(
      { sub: "00000000-0000-0000-0000-000000000000" },
      config.JWT_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 60,
      },
    );

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(404);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("POST /api/auth/logout", () => {
  it("revokes the session family and clears the refresh cookie without affecting other logins", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const loginA = await loginWithGoogle(app, fakeGoogle);
    const loginB = await loginWithGoogle(app, fakeGoogle);

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set(
        "Cookie",
        toCookieHeader({ [REFRESH_COOKIE_NAME]: loginA.refreshToken! }),
      )
      .expect(200);

    expect(logoutRes.body).toMatchObject({ success: true, data: {} });
    const cookieHeader = findCookieHeader(
      getSetCookies(logoutRes),
      REFRESH_COOKIE_NAME,
    );
    expect(cookieHeader).toMatch(/^refresh_token=;/);
    expect(cookieHeader).toContain("Path=/api/auth");

    await request(app)
      .post("/api/auth/refresh")
      .set(
        "Cookie",
        toCookieHeader({ [REFRESH_COOKIE_NAME]: loginA.refreshToken! }),
      )
      .expect(401);

    await request(app)
      .post("/api/auth/refresh")
      .set(
        "Cookie",
        toCookieHeader({ [REFRESH_COOKIE_NAME]: loginB.refreshToken! }),
      )
      .expect(200);
  });

  it("succeeds and clears cookie even without a refresh token cookie", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app).post("/api/auth/logout").expect(200);
    expect(res.body).toMatchObject({ success: true, data: {} });
    expect(
      findCookieHeader(getSetCookies(res), REFRESH_COOKIE_NAME),
    ).toMatch(/^refresh_token=;/);
  });
});

describe("POST /api/auth/me/onboarding", () => {
  it("returns 401 when unauthenticated", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    await request(app).post("/api/auth/me/onboarding").expect(401);
  });

  it("marks the user as onboarded and updates subsequent login redirect", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);
    const accessToken = refreshRes.body.data.accessToken as string;

    const onboardRes = await request(app)
      .post("/api/auth/me/onboarding")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(onboardRes.body).toMatchObject({
      success: true,
      message: "onboarding completed",
      data: {
        user: {
          email: "alice@example.com",
          isOnboarded: true,
        },
      },
    });

    const nextLogin = await loginWithGoogle(app, fakeGoogle);
    expect(nextLogin.callbackRes.headers.location).toBe(
      `${config.FRONTEND_URL}/`,
    );
  });

  it("returns 404 when the authenticated user no longer exists", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const accessToken = jwt.sign(
      { sub: "00000000-0000-0000-0000-000000000000" },
      config.JWT_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 60,
      },
    );

    await request(app)
      .post("/api/auth/me/onboarding")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(404);
  });
});

describe("DELETE /api/auth/me", () => {
  it("returns 401 when unauthenticated", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    await request(app).delete("/api/auth/me").expect(401);
  });

  it("deletes the user and cascaded data, clears refresh cookie, and invalidates tokens", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);
    const user = await db.orm.public.User.first({ googleSub: "google-sub-1" });

    await db.orm.public.Application.create({
      userId: user!.id,
      company: "Acme",
      role: "Backend Engineer",
    });

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);
    const accessToken = refreshRes.body.data.accessToken as string;
    const currentRefreshToken = parseCookieValue(
      getSetCookies(refreshRes),
      REFRESH_COOKIE_NAME,
    )!;

    const deleteRes = await request(app)
      .delete("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(deleteRes.body).toMatchObject({
      success: true,
      message: "account deleted",
      data: {},
    });
    expect(
      findCookieHeader(getSetCookies(deleteRes), REFRESH_COOKIE_NAME),
    ).toMatch(/^refresh_token=;/);

    expect(await db.orm.public.User.first({ id: user!.id })).toBeNull();
    expect(
      await db.orm.public.Session.where({ userId: user!.id }).all(),
    ).toHaveLength(0);
    expect(
      await db.orm.public.Application.where({ userId: user!.id }).all(),
    ).toHaveLength(0);

    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(404);
    await request(app)
      .post("/api/auth/refresh")
      .set(
        "Cookie",
        toCookieHeader({ [REFRESH_COOKIE_NAME]: currentRefreshToken }),
      )
      .expect(401);
  });

  it("returns 404 when the authenticated user no longer exists", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const accessToken = jwt.sign(
      { sub: "00000000-0000-0000-0000-000000000000" },
      config.JWT_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 60,
      },
    );

    const res = await request(app)
      .delete("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(404);
    expect(findCookieHeader(getSetCookies(res), REFRESH_COOKIE_NAME)).toBeUndefined();
  });
});

describe("stress, concurrency, abuse, and failure paths", () => {
  it("sets Secure and 7-day Max-Age on the refresh cookie in production", async () => {
    const fakeGoogle = makeFakeGoogle();
    const prodConfig = makeTestConfig({ NODE_ENV: "production" });
    const app = makeTestApp({
      db,
      config: prodConfig,
      fakes: { googleAuth: fakeGoogle.external },
    });

    const { callbackCookies } = await loginWithGoogle(app, fakeGoogle);
    const refreshHeader = findCookieHeader(callbackCookies, REFRESH_COOKIE_NAME)!;
    expect(refreshHeader).toContain("Secure");
    expect(refreshHeader).toContain("HttpOnly");
    expect(refreshHeader).toContain("SameSite=Lax");
    expect(refreshHeader).toContain("Path=/api/auth");
    expect(refreshHeader).toContain("Max-Age=604800");
  });

  it("allows exactly 1 of 8 concurrent HTTP refreshes to succeed", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);

    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .post("/api/auth/refresh")
          .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! })),
      ),
    );

    const succeeded = responses.filter((r) => r.status === 200);
    const rejected = responses.filter((r) => r.status === 401);
    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(7);

    expect(
      findCookieHeader(getSetCookies(succeeded[0]!), REFRESH_COOKIE_NAME),
    ).toBeDefined();
    for (const r of rejected) {
      expect(
        findCookieHeader(getSetCookies(r), REFRESH_COOKIE_NAME),
      ).toBeUndefined();
    }
    expect(await db.orm.public.Session.all()).toHaveLength(2);
  });

  it("revokes the entire multi-hop chain over HTTP when the original token is replayed past grace window", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken: t1 } = await loginWithGoogle(app, fakeGoogle);

    const r2 = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: t1! }))
      .expect(200);
    const t2 = parseCookieValue(getSetCookies(r2), REFRESH_COOKIE_NAME)!;

    const r3 = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: t2 }))
      .expect(200);
    const t3 = parseCookieValue(getSetCookies(r3), REFRESH_COOKIE_NAME)!;

    await db.orm.public.Session.where({ refreshTokenHash: sha256(t1!) }).update({
      revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
    });

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: t1! }))
      .expect(401);

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: t3 }))
      .expect(401);
  });

  it("rejects an expired refresh token over HTTP without issuing a new cookie", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);

    await db.orm.public.Session.where({
      refreshTokenHash: sha256(refreshToken!),
    }).update({
      expiresAt: new Date(Date.now() - 1_000),
    });

    const res = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(401);
    expect(findCookieHeader(getSetCookies(res), REFRESH_COOKIE_NAME)).toBeUndefined();
  });

  it("leaves no live session when HTTP refresh races with logout", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    for (let i = 0; i < 10; i++) {
      const { refreshToken } = await loginWithGoogle(app, fakeGoogle, {
        sub: `race-http-logout-${i}`,
        email: `race-${i}@example.com`,
      });
      const initial = await db.orm.public.Session.first({
        refreshTokenHash: sha256(refreshToken!),
      });

      const [refreshRes, logoutRes] = await Promise.all([
        request(app)
          .post("/api/auth/refresh")
          .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! })),
        request(app)
          .post("/api/auth/logout")
          .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! })),
      ]);

      expect([200, 401]).toContain(refreshRes.status);
      expect(logoutRes.status).toBe(200);

      const live = (
        await db.orm.public.Session.where({ familyId: initial!.familyId }).all()
      ).filter((s) => s.revokedAt === null);
      expect(
        live,
        `iteration ${i} left live session(s) after concurrent refresh + logout`,
      ).toHaveLength(0);
    }
  });

  it("handles concurrent DELETE /api/auth/me safely (exactly one 200, rest 404)", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);
    const accessToken = refreshRes.body.data.accessToken as string;

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .delete("/api/auth/me")
          .set("Authorization", `Bearer ${accessToken}`),
      ),
    );
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 404, 404, 404]);
  });

  it("is idempotent for repeated onboarding and logout requests", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const { refreshToken } = await loginWithGoogle(app, fakeGoogle);
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: refreshToken! }))
      .expect(200);
    const accessToken = refreshRes.body.data.accessToken as string;
    const currentRefresh = parseCookieValue(
      getSetCookies(refreshRes),
      REFRESH_COOKIE_NAME,
    )!;

    await request(app)
      .post("/api/auth/me/onboarding")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    const secondOnboard = await request(app)
      .post("/api/auth/me/onboarding")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    expect(secondOnboard.body.data.user.isOnboarded).toBe(true);

    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: currentRefresh }))
      .expect(200);
    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: currentRefresh }))
      .expect(200);
  });

  it("isolates User A and User B across logout, onboarding, refresh, and delete", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const loginA = await loginWithGoogle(app, fakeGoogle, {
      sub: "user-a",
      email: "a@example.com",
      name: "Alice",
    });
    const loginB = await loginWithGoogle(app, fakeGoogle, {
      sub: "user-b",
      email: "b@example.com",
      name: "Bob",
    });

    const refreshA = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: loginA.refreshToken! }))
      .expect(200);
    const refreshB = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: loginB.refreshToken! }))
      .expect(200);

    const tokenA = refreshA.body.data.accessToken as string;
    const tokenB = refreshB.body.data.accessToken as string;
    const cookieB = parseCookieValue(getSetCookies(refreshB), REFRESH_COOKIE_NAME)!;

    await request(app)
      .post("/api/auth/me/onboarding")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);
    await request(app)
      .post("/api/auth/logout")
      .set(
        "Cookie",
        toCookieHeader({
          [REFRESH_COOKIE_NAME]: parseCookieValue(
            getSetCookies(refreshA),
            REFRESH_COOKIE_NAME,
          )!,
        }),
      )
      .expect(200);
    await request(app)
      .delete("/api/auth/me")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    const bobMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(200);
    expect(bobMe.body.data.user).toMatchObject({
      email: "b@example.com",
      name: "Bob",
      isOnboarded: false,
    });

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: cookieB }))
      .expect(200);
  });

  it.each([
    ["user cancellation", "?error=access_denied"],
    ["repeated code param", "?code=a&code=b&state=s1"],
    ["repeated state param", "?code=a&state=s1&state=s2"],
  ])("clears OAuth cookies and redirects login_failed on %s", async (_label, qs) => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app)
      .get(`/api/auth/google/callback${qs}`)
      .set(
        "Cookie",
        toCookieHeader({
          [OAUTH_COOKIES.state]: "s1",
          [OAUTH_COOKIES.nonce]: "n1",
          [OAUTH_COOKIES.codeVerifier]: "v1",
        }),
      )
      .expect(302);

    expect(res.headers.location).toBe(
      `${config.FRONTEND_URL}/login?error=login_failed`,
    );
    expectOAuthCookiesCleared(getSetCookies(res));
    expect(fakeGoogle.mocks.getToken).not.toHaveBeenCalled();
  });

  it("handles verifyIdToken failure, empty payload, and missing name safely", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const cookies = toCookieHeader({
      [OAUTH_COOKIES.state]: "s1",
      [OAUTH_COOKIES.nonce]: "n1",
      [OAUTH_COOKIES.codeVerifier]: "v1",
    });

    fakeGoogle.mocks.verifyIdToken.mockRejectedValueOnce(new Error("bad sig"));
    const r1 = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "c1", state: "s1" })
      .set("Cookie", cookies)
      .expect(302);
    expect(r1.headers.location).toBe(`${config.FRONTEND_URL}/login?error=login_failed`);
    expectOAuthCookiesCleared(getSetCookies(r1));

    fakeGoogle.mocks.verifyIdToken.mockResolvedValueOnce({
      getPayload: () => undefined,
    } as LoginTicket);
    const r2 = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "c2", state: "s1" })
      .set("Cookie", cookies)
      .expect(302);
    expect(r2.headers.location).toBe(`${config.FRONTEND_URL}/login?error=login_failed`);

    fakeGoogle.mocks.verifyIdToken.mockResolvedValueOnce({
      getPayload: () => makeGooglePayload({ nonce: "n1", name: undefined }),
    } as LoginTicket);
    const r3 = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "c3", state: "s1" })
      .set("Cookie", cookies)
      .expect(302);
    expect(r3.headers.location).toBe(`${config.FRONTEND_URL}/login?error=login_failed`);
    expect(await db.orm.public.User.all()).toHaveLength(0);
    expect(await db.orm.public.Session.all()).toHaveLength(0);
  });

  it("handles oversized garbage refresh cookies without 500", async () => {
    const fakeGoogle = makeFakeGoogle();
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });
    const huge = "x".repeat(4000);

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `${REFRESH_COOKIE_NAME}=${huge}`)
      .expect(401);

    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", `${REFRESH_COOKIE_NAME}=${huge}`)
      .expect(200);
  });

  it("returns generic 500 without leaking internals when generateCodeVerifierAsync fails", async () => {
    const fakeGoogle = makeFakeGoogle();
    fakeGoogle.mocks.generateCodeVerifierAsync.mockRejectedValueOnce(
      new Error("secret internal oauth detail"),
    );
    const app = makeTestApp({ db, config, fakes: { googleAuth: fakeGoogle.external } });

    const res = await request(app).get("/api/auth/google").expect(500);
    expect(res.body).toMatchObject({
      success: false,
      message: "Internal server error.",
      error: { code: "INTERNAL_SERVER_ERROR" },
    });
    expect(JSON.stringify(res.body)).not.toContain("secret internal");
  });

  it("does not leak database errors when DB is unreachable", async () => {
    const downDb = makeTestDb(UNREACHABLE_DATABASE_URL);
    try {
      const fakeGoogle = makeFakeGoogle();
      const app = makeTestApp({
        db: downDb,
        config,
        fakes: { googleAuth: fakeGoogle.external },
      });
      const validJwt = jwt.sign({ sub: "user-1" }, config.JWT_SECRET, {
        algorithm: JWT_ALGORITHM,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: 60,
      });

      const checks = [
        request(app)
          .post("/api/auth/refresh")
          .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: "any" })),
        request(app)
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${validJwt}`),
        request(app)
          .post("/api/auth/logout")
          .set("Cookie", toCookieHeader({ [REFRESH_COOKIE_NAME]: "any" })),
        request(app)
          .post("/api/auth/me/onboarding")
          .set("Authorization", `Bearer ${validJwt}`),
        request(app)
          .delete("/api/auth/me")
          .set("Authorization", `Bearer ${validJwt}`),
      ];

      for (const req of checks) {
        const res = await req.expect(500);
        expect(res.body).toMatchObject({
          success: false,
          message: "Internal server error.",
          error: { code: "INTERNAL_SERVER_ERROR" },
        });
        expect(JSON.stringify(res.body)).not.toContain("127.0.0.1:1");
      }

      fakeGoogle.mocks.verifyIdToken.mockResolvedValueOnce({
        getPayload: () => makeGooglePayload({ nonce: "n1" }),
      } as LoginTicket);
      const cbRes = await request(app)
        .get("/api/auth/google/callback")
        .query({ code: "c1", state: "s1" })
        .set(
          "Cookie",
          toCookieHeader({
            [OAUTH_COOKIES.state]: "s1",
            [OAUTH_COOKIES.nonce]: "n1",
            [OAUTH_COOKIES.codeVerifier]: "v1",
          }),
        )
        .expect(302);
      expect(cbRes.headers.location).toBe(
        `${config.FRONTEND_URL}/login?error=login_failed`,
      );
      expectOAuthCookiesCleared(getSetCookies(cbRes));
    } finally {
      await downDb.close();
    }
  });
});
