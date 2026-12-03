import { UnauthenticatedError } from "../../error/auth.error.js";
import { ValidationError } from "../../error/client.error.js";
import { sendSuccess } from "../../utils/response.js";
import type { ApplicationService } from "./application.service.js";
import type { Request, Response } from "express";
import {
  applicationQuery,
  applicationSchema,
} from "./application.validation.js";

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

    getApplications: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }
      const result = applicationQuery.safeParse(req.query);
      if (!result.success) {
        throw ValidationError.fromZod(result.error);
      }

      const { applications, total } = await service.getApplications({
        userId,
        applicationQuery: result.data,
      });
      const { page, limit } = result.data;

      return sendSuccess(res, { applications }, "applications fetched", 200, {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      });
    },
  };
};

export type ApplicationHandler = ReturnType<typeof makeApplicationHandler>;
