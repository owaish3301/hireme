import type { DB } from "../../prisma/db.js";
import type { ApplicationData } from "./application.validation.js";

export const makeApplicationRepository = (db: DB) => {
  return {
    createApplication: async ({
      userId,
      applicationData,
    }: {
      userId: string;
      applicationData: ApplicationData;
    }) => {
      return await db.transaction(async (tx) => {
        const application = await tx.orm.public.Application.select(
          "id",
          "userId",
          "jobDescription",
          "company",
          "role",
          "jobUrl",
          "location",
          "workMode",
          "salaryMin",
          "salaryMax",
          "salaryUnit",
          "resume",
          "deadline",
          "status",
          "isArchived",
          "updatedAt",
          "createdAt",
        ).create({
          userId,
          ...applicationData,
        });
        await tx.orm.public.ApplicationEvent.create({
          applicationId: application.id,
          type: "CREATED",
          fromStatus: null,
          toStatus: applicationData.status ?? "WISHLIST",
        });
        return application;
      });
    },
  };
};

export type ApplicationRepository = ReturnType<
  typeof makeApplicationRepository
>;
