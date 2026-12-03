import type { DB } from "../../prisma/db.js";
import type {
  ApplicationData,
  ApplicationQuery,
} from "./application.validation.js";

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

    getApplications: async ({
      userId,
      applicationQuery,
    }: {
      userId: string;
      applicationQuery: ApplicationQuery;
    }) => {
      let query = db.orm.public.Application.where({
        userId,
        isArchived: applicationQuery.isArchived,
        workMode: applicationQuery.workMode,
        status: applicationQuery.status,
      });
      const { orderBy, sort, page, limit, deadlineBefore, deadlineAfter } =
        applicationQuery;
      if (deadlineAfter) {
        query = query.where((u) => u.deadline.gte(deadlineAfter));
      }
      if (deadlineBefore) {
        query = query.where((u) => u.deadline.lte(deadlineBefore));
      }

      const countPromise = query.aggregate((agg) => ({ total: agg.count() }));

      const ordered = query.orderBy([
        (u) => u[orderBy][sort]({ nulls: "last" }),
        (u) => u.id[sort](),
      ]);

      const rowsPromise = ordered
        .limit(limit)
        .offset((page - 1) * limit)
        .select(
          "id",
          "userId",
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
        )
        .all();

      const [applications, { total }] = await Promise.all([
        rowsPromise,
        countPromise,
      ]);
      return { applications, total };
    },
  };
};

export type ApplicationRepository = ReturnType<
  typeof makeApplicationRepository
>;
