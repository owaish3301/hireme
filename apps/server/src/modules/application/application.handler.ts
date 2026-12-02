import { UnauthenticatedError } from "../../error/auth.error.js";
import { ValidationError } from "../../error/client.error.js";
import { sendSuccess } from "../../utils/response.js";
import type { ApplicationService } from "./application.service.js";
import type { Request, Response } from "express";
import { applicationSchema } from "./application.validation.js";

export const makeApplicationHandler = (service: ApplicationService) => {
  return {
    createApplication: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const result = applicationSchema.safeParse(req.body);
      if (!result.success) {
        throw ValidationError.fromZod(result.error);
      }

      const application = await service.createApplication({
        userId,
        data: result.data,
      });

      return sendSuccess(
        res,
        { application },
        "application created successfully",
        201,
      );
    },
  };
};

export type ApplicationHandler = ReturnType<typeof makeApplicationHandler>;
