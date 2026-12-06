import { NotFoundError, ValidationError } from "../../error/client.error.js";
import type { ApplicationRepository } from "./application.repository.js";
import {
  isValidSalaryRange,
  salaryRangeError,
  type ApplicationData,
  type ApplicationQuery,
  type ApplicationStatus,
  type ApplicationUpdateData,
} from "./application.validation.js";

export const makeApplicationService = (repository: ApplicationRepository) => {
  return {
    createApplication: async ({
      userId,
      data,
    }: {
      userId: string;
      data: ApplicationData;
    }) => {
      const application = await repository.createApplication({
        userId,
        applicationData: data,
      });
      return application;
    },

    getApplications: async ({
      userId,
      applicationQuery,
    }: {
      userId: string;
      applicationQuery: ApplicationQuery;
    }) => {
      const applications = await repository.getApplications({
        userId,
        applicationQuery,
      });

      return applications;
    },

    getAnApplication: async ({
      userId,
      applicationId,
    }: {
      userId: string;
      applicationId: string;
    }) => {
      const application = await repository.getAnApplication({
        userId,
        applicationId,
      });
      if (!application) {
        throw new NotFoundError("no application found with the given id");
      }
      return application;
    },

    updateAnApplication: async ({
      userId,
      applicationId,
      applicationData,
    }: {
      userId: string;
      applicationId: string;
      applicationData: ApplicationUpdateData;
    }) => {
      const application = await repository.updateAnApplication({
        userId,
        applicationId,
        applicationData,
        // runs inside the transaction against the current row, so a PATCH of
        // only one salary bound is still checked against the stored other bound
        validate: (existing) => {
          const merged = {
            salaryMin:
              applicationData.salaryMin !== undefined
                ? applicationData.salaryMin
                : existing.salaryMin,
            salaryMax:
              applicationData.salaryMax !== undefined
                ? applicationData.salaryMax
                : existing.salaryMax,
          };
          if (!isValidSalaryRange(merged)) {
            throw new ValidationError([
              {
                field: salaryRangeError.path.join("."),
                message: salaryRangeError.message,
              },
            ]);
          }
        },
      });
      if (!application) {
        throw new NotFoundError("no application found with the given id");
      }
      return application;
    },

    updateStatus: async (args: {
      userId: string;
      applicationId: string;
      status: ApplicationStatus;
    }) => {
      const application = await repository.updateStatus(args);
      if (!application) {
        throw new NotFoundError("no application found with the given id");
      }
      return application;
    },

    setArchived: async (args: {
      userId: string;
      applicationId: string;
      isArchived: boolean;
    }) => {
      const application = await repository.setArchived(args);
      if (!application) {
        throw new NotFoundError("no application found with the given id");
      }
      return application;
    },

    deleteAnApplication: async (args: {
      userId: string;
      applicationId: string;
    }) => {
      const deleted = await repository.deleteAnApplication(args);
      if (!deleted) {
        throw new NotFoundError("no application found with the given id");
      }
      return deleted;
    },

    getEvents: async (args: { userId: string; applicationId: string }) => {
      const events = await repository.getEvents(args);
      if (!events) {
        throw new NotFoundError("no application found with the given id");
      }
      return events;
    },

    getStats: async ({ userId }: { userId: string }) => {
      const rows = await repository.getStats({ userId });

      // byStatus counts the active (non-archived) pipeline only;
      // every status is present so the client never has to default missing keys
      const byStatus: Record<ApplicationStatus, number> = {
        WISHLIST: 0,
        APPLIED: 0,
        OA: 0,
        INTERVIEW: 0,
        OFFER: 0,
        REJECTED: 0,
        GHOSTED: 0,
      };
      let active = 0;
      let archived = 0;

      for (const row of rows) {
        const count = Number(row.count);
        if (row.isArchived) {
          archived += count;
        } else {
          active += count;
          byStatus[row.status] += count;
        }
      }

      return { total: active + archived, active, archived, byStatus };
    },
  };
};

export type ApplicationService = ReturnType<typeof makeApplicationService>;
