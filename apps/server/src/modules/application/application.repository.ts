import type { DB } from "../../prisma/db.js";
import type {
  ApplicationData,
  ApplicationQuery,
  ApplicationUpdateData,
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
      const {
        orderBy,
        sort,
        page,
        limit,
        deadlineBefore,
        deadlineAfter,
        search,
      } = applicationQuery;

      if (deadlineAfter) {
        query = query.where((u) => u.deadline.gte(deadlineAfter));
      }
      if (deadlineBefore) {
        const endOfDay = new Date(
          deadlineBefore.getTime() + 24 * 60 * 60 * 1000,
        );
        query = query.where((u) => u.deadline.lt(endOfDay));
      }

      if (search) {
        // escape LIKE wildcards so "50%" or "c_o" match literally
        const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
        query = query.where((u, { fns }) =>
          fns.or(u.company.ilike(pattern), u.role.ilike(pattern)),
        );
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

    getAnApplication: async ({
      userId,
      applicationId,
    }: {
      userId: string;
      applicationId: string;
    }) => {
      const application = await db.orm.public.Application.select(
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
      )
        .where({
          userId,
          id: applicationId,
        })
        .first();

      return application;
    },

    updateAnApplication: async ({
      userId,
      applicationId,
      applicationData,
      validate,
    }: {
      userId: string;
      applicationId: string;
      applicationData: ApplicationUpdateData;
      validate?: (existing: {
        salaryMin: number | null;
        salaryMax: number | null;
      }) => void;
    }) => {
      return await db.transaction(async (tx) => {
        const existing = await tx.orm.public.Application.select(
          "status",
          "salaryMin",
          "salaryMax",
        )
          .where({ userId, id: applicationId })
          .first();
        if (!existing) {
          return null;
        }

        validate?.(existing);

        const application = await tx.orm.public.Application.where({
          userId,
          id: applicationId,
        })
          .select(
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
          )
          .update({
            ...applicationData,
          });

        if (
          application &&
          applicationData.status !== undefined &&
          applicationData.status !== existing.status
        ) {
          await tx.orm.public.ApplicationEvent.create({
            applicationId,
            type: "STATUS_CHANGED",
            fromStatus: existing.status,
            toStatus: applicationData.status,
          });
        }

        return application;
      });
    },
  };
};

export type ApplicationRepository = ReturnType<
  typeof makeApplicationRepository
>;
