import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { TokenPayload } from "google-auth-library";
import {
  type AuthRepository,
  makeAuthRepository,
} from "../../modules/auth/auth.repository.js";
import { makeTestDb, resetDb } from "../setup/helpers.js";
import type { DB } from "../../prisma/db.js";
import {
  REFRESH_REUSE_GRACE_MS,
  REFRESH_TOKEN_TTL_MS,
} from "../../modules/auth/auth.constant.js";
import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";

const userPayload: TokenPayload = {
  sub: "abcdef",
  email: "abc@example.com",
  name: "test",
  picture: undefined,
  iss: "",
  aud: "",
  iat: 0,
  exp: 0,
};

let db: DB;
let repository: AuthRepository;

beforeAll(() => {
  db = makeTestDb();
  repository = makeAuthRepository(db);
});

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await db.close();
});

describe("create new user", () => {
  it("should create new user", async () => {
    const user = await repository.createNewUser(userPayload);
    const userInDb = await db.orm.public.User.first({
      googleSub: userPayload.sub,
    });
    expect(userInDb).not.toBeNull();
    expect(userInDb!.id).toBe(user.id);
    expect(userInDb!.email).toBe(user.email);
  });

  it("should update the user on second login with different payload", async () => {
    const user1 = await repository.createNewUser(userPayload);
    const user2 = await repository.createNewUser({
      ...userPayload,
      name: "test2",
    });

    expect(user1.id).toBe(user2.id);
    expect(user2.name).toBe("test2");
    const all = await db.orm.public.User.where({
      googleSub: userPayload.sub,
    }).all();
    expect(all).toHaveLength(1);
  });

  it("should reject user with no email", async () => {
    await expect(
      repository.createNewUser({ ...userPayload, email: undefined }),
    ).rejects.toThrow(AuthError);
  });
});

describe("create sessions", () => {
  it("should create a new session", async () => {
    const user = await repository.createNewUser(userPayload);
    const before = Date.now();
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "hash-1",
    });

    const session = await db.orm.public.Session.first({
      refreshTokenHash: "hash-1",
    });
    expect(session).not.toBeNull();
    expect(session!.userId).toBe(user.id);
    expect(session!.familyId).toEqual(expect.any(String));
    expect(session!.revokedAt).toBeNull();
    expect(session!.replacedById).toBeNull();

    const ttl = session!.expiresAt.getTime() - before;
    expect(ttl).toBeGreaterThan(REFRESH_TOKEN_TTL_MS - 5_000);
    expect(ttl).toBeLessThan(REFRESH_TOKEN_TTL_MS + 5_000);
  });

  it("should reject a duplicate refresh token hash", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "hash-1",
    });
    await expect(
      repository.createNewSession({
        userId: user.id,
        refreshTokenHash: "hash-1",
      }),
    ).rejects.toThrow();
  });
});

describe("rotate session", () => {
  it("should throw when old session does not exist", async () => {
    await expect(
      repository.rotateSession({
        refreshTokenHash: "does-not-exist",
        newRefreshTokenHash: "def",
      }),
    ).rejects.toThrow(UnauthenticatedError);
  });

  it("should not revoke the session family for a duplicate refresh within the grace period", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abc",
    });
    await repository.rotateSession({
      refreshTokenHash: "abc",
      newRefreshTokenHash: "def",
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "abc",
        newRefreshTokenHash: "ghi",
      }),
    ).rejects.toThrow(UnauthenticatedError);

    const currentSession = await db.orm.public.Session.first({
      refreshTokenHash: "def",
    });
    expect(currentSession!.revokedAt).toBeNull();
  });

  it("should revoke the session family for a duplicate refresh after the grace period", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abc",
    });
    await repository.rotateSession({
      refreshTokenHash: "abc",
      newRefreshTokenHash: "def",
    });

    // pretend the rotation happened long ago
    await db.orm.public.Session.where({ refreshTokenHash: "abc" }).update({
      revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "abc",
        newRefreshTokenHash: "ghi",
      }),
    ).rejects.toThrow(UnauthenticatedError);

    const newSession = await db.orm.public.Session.first({
      refreshTokenHash: "def",
    });
    expect(newSession!.revokedAt).not.toBeNull();
  });

  it("lets only 1 of 2 simultaneous refreshes win", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abc",
    });

    const results = await Promise.allSettled([
      repository.rotateSession({
        refreshTokenHash: "abc",
        newRefreshTokenHash: "def",
      }),
      repository.rotateSession({
        refreshTokenHash: "abc",
        newRefreshTokenHash: "ghi",
      }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);

    // the loser's transaction rolled back: old + one new session
    const sessions = await db.orm.public.Session.where({
      userId: user.id,
    }).all();
    expect(sessions).toHaveLength(2);
  });

  it("should rotate session", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abcd",
    });

    const userId = await repository.rotateSession({
      refreshTokenHash: "abcd",
      newRefreshTokenHash: "efgh",
    });
    expect(userId).toBe(user.id);
    const oldSession = await db.orm.public.Session.where({
      refreshTokenHash: "abcd",
    }).first();
    const newSession = await db.orm.public.Session.where({
      refreshTokenHash: "efgh",
    }).first();
    expect(oldSession?.revokedAt).not.toBeNull();
    expect(oldSession?.familyId).toBe(newSession?.familyId);
    expect(oldSession?.replacedById).toBe(newSession?.id);
  });

  it("rejects expired session to rotate session", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abcd",
    });

    // updating the session's expiry to 10ms in the past
    await db.orm.public.Session.where({ refreshTokenHash: "abcd" }).update({
      expiresAt: new Date(Date.now() - 10),
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "abcd",
        newRefreshTokenHash: "efgh",
      }),
    ).rejects.toThrow(UnauthenticatedError);
  });

  it("rejects rotation for revoked session", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abcd",
    });

    await db.orm.public.Session.where({ refreshTokenHash: "abcd" }).update({
      revokedAt: new Date(Date.now()),
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "abcd",
        newRefreshTokenHash: "efgh",
      }),
    ).rejects.toThrow(UnauthenticatedError);
  });
});
