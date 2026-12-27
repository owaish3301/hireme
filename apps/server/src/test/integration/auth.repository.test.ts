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

  it("should reject user with no name", async () => {
    await expect(
      repository.createNewUser({ ...userPayload, name: undefined }),
    ).rejects.toThrow(AuthError);
  });

  it("should update email and avatar on later login", async () => {
    await repository.createNewUser(userPayload);
    const updated = await repository.createNewUser({
      ...userPayload,
      email: "new@example.com",
      picture: "https://example.com/a.png",
    });
    expect(updated.email).toBe("new@example.com");
    expect(updated.avatarUrl).toBe("https://example.com/a.png");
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
    expect(currentSession).not.toBeNull();
    expect(currentSession!.revokedAt).toBeNull();

    // the old session is still the same rotated row
    const oldSession = await db.orm.public.Session.first({
      refreshTokenHash: "abc",
    });
    expect(oldSession!.replacedById).toBe(currentSession!.id);

    // no session was created for the rejected request
    const rejected = await db.orm.public.Session.first({
      refreshTokenHash: "ghi",
    });
    expect(rejected).toBeNull();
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

    const rejected = await db.orm.public.Session.first({
      refreshTokenHash: "ghi",
    });
    expect(rejected).toBeNull();
  });

  it("concurrent refreshes of one token produce exactly one new session", async () => {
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
    expect(oldSession).not.toBeNull();
    expect(newSession).not.toBeNull();
    expect(oldSession!.revokedAt).not.toBeNull();
    expect(oldSession!.familyId).toBe(newSession!.familyId);
    expect(oldSession!.replacedById).toBe(newSession!.id);
    expect(newSession!.userId).toBe(user.id);
    expect(newSession!.revokedAt).toBeNull();
    expect(newSession!.replacedById).toBeNull();
  });

  // pins check order: reuse detection runs before the expiry check, so an
  // expired token is still treated as theft rather than a plain rejection.
  // the expiry branch itself is covered by "rejects expired session to rotate session".
  it("treats reuse of a rotated token as theft even after it has expired", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "abc",
    });
    await repository.rotateSession({
      refreshTokenHash: "abc",
      newRefreshTokenHash: "def",
    });

    await db.orm.public.Session.where({ refreshTokenHash: "abc" }).update({
      revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
      expiresAt: new Date(Date.now() - 10),
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "abc",
        newRefreshTokenHash: "ghi",
      }),
    ).rejects.toThrow(UnauthenticatedError);

    const current = await db.orm.public.Session.first({
      refreshTokenHash: "def",
    });
    expect(current!.revokedAt).not.toBeNull();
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

    const session = await db.orm.public.Session.first({
      refreshTokenHash: "abcd",
    });
    // another live session in the same family
    await db.orm.public.Session.create({
      userId: user.id,
      refreshTokenHash: "sibling",
      familyId: session!.familyId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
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

    // reuse of a revoked token is treated as theft: the family is revoked
    const sibling = await db.orm.public.Session.first({
      refreshTokenHash: "sibling",
    });
    expect(sibling!.revokedAt).not.toBeNull();

    const created = await db.orm.public.Session.first({
      refreshTokenHash: "efgh",
    });
    expect(created).toBeNull();
  });
});

describe("get me", () => {
  it("returns the user's profile", async () => {
    const user = await repository.createNewUser(userPayload);
    const me = await repository.getMe(user.id);
    expect(me).toMatchObject({
      id: user.id,
      email: userPayload.email,
      name: userPayload.name,
      isOnboarded: false,
    });
  });

  it("returns nothing for an unknown user", async () => {
    const me = await repository.getMe("00000000-0000-0000-0000-000000000000");
    expect(me).toBeFalsy();
  });
});

describe("revoke sessions", () => {
  it("revokes every live session in the token's family only", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "abc" });
    await repository.rotateSession({
      refreshTokenHash: "abc",
      newRefreshTokenHash: "def",
    });
    // a separate login (different family) must survive
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "other" });

    await repository.revokeSessions("def");

    const def = await db.orm.public.Session.first({ refreshTokenHash: "def" });
    const other = await db.orm.public.Session.first({ refreshTokenHash: "other" });
    expect(def!.revokedAt).not.toBeNull();
    expect(other!.revokedAt).toBeNull();
  });

  it("does nothing for an unknown token", async () => {
    await expect(repository.revokeSessions("nope")).resolves.toBeUndefined();
  });

  it("revokes live sessions in the family even when given an already-rotated token", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "abc" });
    await repository.rotateSession({
      refreshTokenHash: "abc",
      newRefreshTokenHash: "def",
    });

    await repository.revokeSessions("abc");

    const def = await db.orm.public.Session.first({ refreshTokenHash: "def" });
    expect(def!.revokedAt).not.toBeNull();
  });
});

describe("complete onboarding", () => {
  it("marks the user as onboarded and returns the updated profile", async () => {
    const user = await repository.createNewUser(userPayload);
    expect(user.isOnboarded).toBe(false);

    const updated = await repository.completeOnboarding(user.id);
    expect(updated).toMatchObject({
      id: user.id,
      email: userPayload.email,
      name: userPayload.name,
      isOnboarded: true,
    });

    const inDb = await db.orm.public.User.first({ id: user.id });
    expect(inDb!.isOnboarded).toBe(true);
  });

  it("returns nothing for an unknown user", async () => {
    const updated = await repository.completeOnboarding(
      "00000000-0000-0000-0000-000000000000",
    );
    expect(updated).toBeFalsy();
  });
});

describe("delete user", () => {
  it("deletes the user and cascades to sessions, applications, events, and notes", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "hash-1",
    });
    const app = await db.orm.public.Application.create({
      userId: user.id,
      company: "Acme",
      role: "Engineer",
    });
    await db.orm.public.ApplicationEvent.create({
      applicationId: app.id,
      type: "CREATED",
      fromStatus: null,
      toStatus: "WISHLIST",
    });
    await db.orm.public.ApplicationNote.create({
      applicationId: app.id,
      text: "follow up",
    });

    const deleted = await repository.deleteUser(user.id);
    expect(deleted).toEqual({ id: user.id });

    expect(await db.orm.public.User.first({ id: user.id })).toBeNull();
    expect(
      await db.orm.public.Session.where({ userId: user.id }).all(),
    ).toHaveLength(0);
    expect(
      await db.orm.public.Application.where({ userId: user.id }).all(),
    ).toHaveLength(0);
    expect(
      await db.orm.public.ApplicationEvent.where({
        applicationId: app.id,
      }).all(),
    ).toHaveLength(0);
    expect(
      await db.orm.public.ApplicationNote.where({
        applicationId: app.id,
      }).all(),
    ).toHaveLength(0);
  });

  it("returns nothing for an unknown user", async () => {
    const deleted = await repository.deleteUser(
      "00000000-0000-0000-0000-000000000000",
    );
    expect(deleted).toBeFalsy();
  });
});

describe("stress, concurrency, and edge cases", () => {
  it("rejects whitespace-only email or name when creating a user", async () => {
    await expect(
      repository.createNewUser({ ...userPayload, email: "   " }),
    ).rejects.toThrow(AuthError);
    await expect(
      repository.createNewUser({ ...userPayload, name: "   " }),
    ).rejects.toThrow(AuthError);
  });

  it("handles concurrent first-time logins for the same googleSub without duplicate users", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        repository.createNewUser({ ...userPayload, name: `user-${i}` }),
      ),
    );

    const ids = new Set(results.map((u) => u.id));
    expect(ids.size).toBe(1);
    const all = await db.orm.public.User.where({
      googleSub: userPayload.sub,
    }).all();
    expect(all).toHaveLength(1);
  });

  it("allows exactly 1 winner out of 10 concurrent refreshes on one token", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({
      userId: user.id,
      refreshTokenHash: "hot-token",
    });

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        repository.rotateSession({
          refreshTokenHash: "hot-token",
          newRefreshTokenHash: `next-${i}`,
        }),
      ),
    );

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(9);

    const sessions = await db.orm.public.Session.where({
      userId: user.id,
    }).all();
    expect(sessions).toHaveLength(2);
    expect(sessions.filter((s) => s.revokedAt === null)).toHaveLength(1);
  });

  it("revokes the entire multi-hop family when the oldest token is replayed after grace period", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "t1" });
    await repository.rotateSession({ refreshTokenHash: "t1", newRefreshTokenHash: "t2" });
    await repository.rotateSession({ refreshTokenHash: "t2", newRefreshTokenHash: "t3" });
    await repository.rotateSession({ refreshTokenHash: "t3", newRefreshTokenHash: "t4" });
    // separate login family must survive
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "other-family" });

    await db.orm.public.Session.where({ refreshTokenHash: "t1" }).update({
      revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
    });

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) =>
        repository.rotateSession({
          refreshTokenHash: "t1",
          newRefreshTokenHash: `attacker-${i}`,
        }),
      ),
    );
    expect(results.every((r) => r.status === "rejected")).toBe(true);

    const t4 = await db.orm.public.Session.first({ refreshTokenHash: "t4" });
    const other = await db.orm.public.Session.first({ refreshTokenHash: "other-family" });
    expect(t4!.revokedAt).not.toBeNull();
    expect(other!.revokedAt).toBeNull();

    for (let i = 0; i < 5; i++) {
      expect(
        await db.orm.public.Session.first({ refreshTokenHash: `attacker-${i}` }),
      ).toBeNull();
    }
  });

  it("revokes the family immediately when a logged-out token is reused inside the grace period", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "logged-out" });
    const row = await db.orm.public.Session.first({ refreshTokenHash: "logged-out" });
    await db.orm.public.Session.create({
      userId: user.id,
      refreshTokenHash: "family-sibling",
      familyId: row!.familyId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });

    await repository.revokeSessions("logged-out");
    // keep sibling active to verify replay of logged-out token kills it even inside grace window
    await db.orm.public.Session.where({ refreshTokenHash: "family-sibling" }).update({
      revokedAt: null,
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "logged-out",
        newRefreshTokenHash: "replay-attempt",
      }),
    ).rejects.toThrow(UnauthenticatedError);

    const sibling = await db.orm.public.Session.first({ refreshTokenHash: "family-sibling" });
    expect(sibling!.revokedAt).not.toBeNull();
  });

  it("revokes the family when a session row has replacedById set but revokedAt is null", async () => {
    const user = await repository.createNewUser(userPayload);
    await repository.createNewSession({ userId: user.id, refreshTokenHash: "s1" });
    await repository.rotateSession({ refreshTokenHash: "s1", newRefreshTokenHash: "s2" });
    await db.orm.public.Session.where({ refreshTokenHash: "s1" }).update({
      revokedAt: null,
    });

    await expect(
      repository.rotateSession({
        refreshTokenHash: "s1",
        newRefreshTokenHash: "s3",
      }),
    ).rejects.toThrow(UnauthenticatedError);

    const s2 = await db.orm.public.Session.first({ refreshTokenHash: "s2" });
    expect(s2!.revokedAt).not.toBeNull();
  });

  it("leaves no active session in the family when rotateSession races with revokeSessions", async () => {
    const user = await repository.createNewUser(userPayload);

    for (let i = 0; i < 15; i++) {
      const token = `race-logout-${i}`;
      await repository.createNewSession({
        userId: user.id,
        refreshTokenHash: token,
      });
      const initial = await db.orm.public.Session.first({
        refreshTokenHash: token,
      });

      const [rotateResult] = await Promise.allSettled([
        repository.rotateSession({
          refreshTokenHash: token,
          newRefreshTokenHash: `${token}-next`,
        }),
        repository.revokeSessions(token),
      ]);

      // if rotate rejected, the transaction must have rolled back cleanly
      if (rotateResult.status === "rejected") {
        expect(rotateResult.reason).toBeInstanceOf(UnauthenticatedError);
      }

      const activeInFamily = (
        await db.orm.public.Session.where({ familyId: initial!.familyId }).all()
      ).filter((s) => s.revokedAt === null);
      expect(
        activeInFamily,
        `iteration ${i} left active session(s) after concurrent logout + refresh`,
      ).toHaveLength(0);
    }
  });

  it("handles rotateSession racing with deleteUser without throwing a database error", async () => {
    for (let i = 0; i < 20; i++) {
      const user = await repository.createNewUser({
        ...userPayload,
        sub: `race-del-sub-${i}`,
      });
      const token = `race-del-token-${i}`;
      await repository.createNewSession({
        userId: user.id,
        refreshTokenHash: token,
      });

      const [rotateResult] = await Promise.allSettled([
        repository.rotateSession({
          refreshTokenHash: token,
          newRefreshTokenHash: `${token}-next`,
        }),
        repository.deleteUser(user.id),
      ]);

      if (rotateResult.status === "rejected") {
        expect(rotateResult.reason).toBeInstanceOf(UnauthenticatedError);
      }
      expect(
        await db.orm.public.Session.where({ userId: user.id }).all(),
      ).toHaveLength(0);
    }
  });

  it("is idempotent for completeOnboarding and safe for concurrent deleteUser", async () => {
    const user = await repository.createNewUser(userPayload);
    const first = await repository.completeOnboarding(user.id);
    const second = await repository.completeOnboarding(user.id);
    expect(first!.isOnboarded).toBe(true);
    expect(second!.isOnboarded).toBe(true);

    const deletes = await Promise.all([
      repository.deleteUser(user.id),
      repository.deleteUser(user.id),
      repository.deleteUser(user.id),
    ]);
    expect(deletes.filter(Boolean)).toHaveLength(1);
  });

  it("isolates sessions and account mutations across different users", async () => {
    const userA = await repository.createNewUser({
      ...userPayload,
      sub: "sub-a",
      email: "a@example.com",
    });
    const userB = await repository.createNewUser({
      ...userPayload,
      sub: "sub-b",
      email: "b@example.com",
    });
    await repository.createNewSession({ userId: userA.id, refreshTokenHash: "tok-a" });
    await repository.createNewSession({ userId: userB.id, refreshTokenHash: "tok-b" });

    await repository.revokeSessions("tok-a");
    await repository.completeOnboarding(userA.id);
    await repository.deleteUser(userA.id);

    const bInDb = await repository.getMe(userB.id);
    expect(bInDb).toMatchObject({ id: userB.id, isOnboarded: false });
    const bSession = await db.orm.public.Session.first({ refreshTokenHash: "tok-b" });
    expect(bSession!.revokedAt).toBeNull();
  });
});
