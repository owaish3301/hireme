import { NotFoundError } from "../../error/client.error.js";
import type { ApplicationRepository } from "./application.repository.js";
import type {
  ApplicationData,
  ApplicationQuery,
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
  };
};

export type ApplicationService = ReturnType<typeof makeApplicationService>;
