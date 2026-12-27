import type { TokenPayload } from "google-auth-library";
import type { DB } from "../../prisma/db.js";
import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";
import { errors } from "../../error/constants.js";
import { randomUUID } from "node:crypto";
import {
  REFRESH_REUSE_GRACE_MS,
  REFRESH_TOKEN_TTL_MS,
} from "./auth.constant.js";

export const makeAuthRepository = (db: DB) => {
  const revokeSessionFamily = async (familyId: string) => {
    return db.orm.public.Session.where({ familyId })
      .where((s) => s.revokedAt.isNull())
      .updateAndCount({ revokedAt: new Date() });
  };
  return {
    createNewUser: async (userInfo: TokenPayload) => {
      const { sub, email, name, picture } = userInfo;
      if (!email?.trim() || !name?.trim()) {
        throw new AuthError("google account missing email or name", {
          statusCode: 500,
          code: errors.INTERNAL_SERVER_ERROR,
        });
      }
      const user = await db.orm.public.User.select(
        "id",
        "name",
        "email",
        "avatarUrl",
        "isOnboarded",
      ).upsert({
        create: { googleSub: sub, email, name, avatarUrl: picture },
        update: { name, email, avatarUrl: picture },
        conflictOn: { googleSub: sub },
      });

      return user;
    },

    createNewSession: async ({
      userId,
      refreshTokenHash,
    }: {
      userId: string;
      refreshTokenHash: string;
    }) => {
      await db.orm.public.Session.create({
        userId,
        refreshTokenHash,
        familyId: randomUUID(),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      });
    },

    rotateSession: async ({
      refreshTokenHash,
      newRefreshTokenHash,
    }: {
      refreshTokenHash: string;
      newRefreshTokenHash: string;
    }) => {
      const oldSession = await db.orm.public.Session.whereUnique({
        refreshTokenHash,
      }).first();
      if (!oldSession) {
        throw new UnauthenticatedError();
      }

      // grace window: the token was rotated moments ago, most likely by a
      // parallel request from another tab or a retry after a network blip.
      // reject this request but don't treat it as theft, so the family survives.
      if (
        oldSession.replacedById &&
        oldSession.revokedAt &&
        Date.now() - oldSession.revokedAt.getTime() < REFRESH_REUSE_GRACE_MS
      ) {
        throw new UnauthenticatedError();
      }

      if (oldSession.revokedAt || oldSession.replacedById) {
        // reuse outside the grace window (or a logged-out session):
        // assume the token was stolen and revoke the whole session family
        await revokeSessionFamily(oldSession.familyId);
        throw new UnauthenticatedError();
      }

      if (oldSession.expiresAt < new Date()) {
        throw new UnauthenticatedError();
      }

      await db.transaction(async (tx) => {
        // lock the User row first (matching deleteUser's lock order) so a
        // concurrent account deletion either finishes first (returning 0 rows
        // here) or waits until this transaction commits before cascading
        const userExists = await tx.query(
          tx.raw.sql`SELECT 1 AS ok FROM "User" WHERE id = ${oldSession.userId} FOR KEY SHARE`
            .returnsRow({ ok: "pg/int4@1" })
            .build(),
        );
        if (userExists.length === 0) {
          throw new UnauthenticatedError();
        }

        const newSession = await tx.orm.public.Session.create({
          userId: oldSession.userId,
          refreshTokenHash: newRefreshTokenHash,
          familyId: oldSession.familyId,
          expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        });

        const updated = await tx.orm.public.Session.where({ id: oldSession.id })
          .where((s) => s.revokedAt.isNull())
          .update({
            replacedById: newSession.id,
            revokedAt: new Date(),
          });
        if (!updated) {
          // guard against race condition so 2 refresh at once only 1 can revoke the old session
          throw new UnauthenticatedError();
        }
      });

      return oldSession.userId;
    },

    getMe: async (userId: string) => {
      const user = await db.orm.public.User.select(
        "avatarUrl",
        "email",
        "id",
        "isOnboarded",
        "name",
      ).first({ id: userId });
      return user;
    },

    revokeSessions: async (refreshTokenHash: string) => {
      const session = await db.orm.public.Session.select("familyId").first({
        refreshTokenHash,
      });

      if (!session) {
        return;
      }
      await revokeSessionFamily(session.familyId);
      return;
    },

    completeOnboarding: async (userId: string) => {
      return await db.orm.public.User.where({ id: userId })
        .select("avatarUrl", "email", "id", "isOnboarded", "name")
        .update({ isOnboarded: true });
    },

    deleteUser: async (userId: string) => {
      // sessions, applications, and their events and notes go with it (onDelete: Cascade)
      return await db.orm.public.User.where({ id: userId })
        .select("id")
        .delete();
    },
  };
};

export type AuthRepository = ReturnType<typeof makeAuthRepository>;
