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
  };
};

export type ApplicationService = ReturnType<typeof makeApplicationService>;
