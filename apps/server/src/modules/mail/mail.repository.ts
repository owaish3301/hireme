import type { DB } from "../../prisma/db.js";

export interface UpsertEmailInput {
  userId: string;
  address: string;
  googleSub: string;
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: Date;
}

export const makeMailRepository = (db: DB) => {
  return {
    upsertEmail: async ({
      userId,
      address,
      googleSub,
      accessToken,
      refreshToken,
      tokenExpiresAt,
    }: UpsertEmailInput) => {
      const updateData: {
        address: string;
        accessToken: string;
        tokenExpiresAt: Date;
        syncStatus: "ACTIVE";
        refreshToken?: string;
      } = {
        address,
        accessToken,
        tokenExpiresAt,
        syncStatus: "ACTIVE",
      };

      // Only overwrite refreshToken when Google returns a new one
      if (refreshToken) {
        updateData.refreshToken = refreshToken;
      }

      return db.orm.public.Email.select(
        "id",
        "address",
        "userId",
        "googleSub",
        "syncStatus",
        "lastSyncedOn",
        "createdAt",
      ).upsert({
        create: {
          userId,
          address,
          googleSub,
          accessToken,
          refreshToken: refreshToken ?? "",
          tokenExpiresAt,
          syncStatus: "ACTIVE",
        },
        update: updateData,
        conflictOn: { googleSub },
      });
    },

    getEmailByUserId: async (userId: string) => {
      const emails = await db.orm.public.Email.where({ userId })
        .select("address", "createdAt", "id", "syncStatus", "lastSyncedOn")
        .orderBy((u) => u.createdAt.desc())
        .all();

      return emails;
    },
  };
};

export type MailRepository = ReturnType<typeof makeMailRepository>;
