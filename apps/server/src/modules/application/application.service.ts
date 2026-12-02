import type { ApplicationRepository } from "./application.repository.js";
import type { ApplicationData } from "./application.validation.js";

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
  };
};

export type ApplicationService = ReturnType<typeof makeApplicationService>;
