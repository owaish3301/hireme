import { UnauthenticatedError } from "../../error/auth.error.js";
import { ValidationError } from "../../error/client.error.js";
import { sendSuccess } from "../../utils/response.js";
import type { ApplicationService } from "./application.service.js";
import type { Request, Response } from "express";
import {
  applicationArchiveSchema,
  applicationIdSchema,
  applicationStatusSchema,
  applicationQuerySchema,
  applicationSchema,
  applicationUpdateSchema,
} from "./application.validation.js";

export const makeApplicationHandler = (service: ApplicationService) => {
  return {
    createApplication: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationDataParsed = applicationSchema.safeParse(req.body);
      if (!applicationDataParsed.success) {
        throw ValidationError.fromZod(applicationDataParsed.error);
      }

      const application = await service.createApplication({
        userId,
        data: applicationDataParsed.data,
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
      const applicationQueryParsed = applicationQuerySchema.safeParse(
        req.query,
      );
      if (!applicationQueryParsed.success) {
        throw ValidationError.fromZod(applicationQueryParsed.error);
      }

      const { applications, total } = await service.getApplications({
        userId,
        applicationQuery: applicationQueryParsed.data,
      });
      const { page, limit } = applicationQueryParsed.data;

      return sendSuccess(res, { applications }, "applications fetched", 200, {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      });
    },

    getAnApplication: async (req: Request, res: Response) => {
      const { userId } = req;

      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParamParsed = applicationIdSchema.safeParse(
        req.params,
      );
      if (!applicationIdParamParsed.success) {
        throw ValidationError.fromZod(applicationIdParamParsed.error);
      }
      const application = await service.getAnApplication({
        userId,
        applicationId: applicationIdParamParsed.data.id,
      });
      return sendSuccess(res, { application });
    },

    updateAnApplication: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParsed = applicationIdSchema.safeParse(req.params);
      if (!applicationIdParsed.success) {
        throw ValidationError.fromZod(applicationIdParsed.error);
      }

      const applicationDataParsed = applicationUpdateSchema.safeParse(req.body);
      if (!applicationDataParsed.success) {
        throw ValidationError.fromZod(applicationDataParsed.error);
      }

      const application = await service.updateAnApplication({
        userId,
        applicationId: applicationIdParsed.data.id,
        applicationData: applicationDataParsed.data,
      });

      return sendSuccess(
        res,
        { application },
        "application updated successfully",
        200,
      );
    },

    updateStatus: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParsed = applicationIdSchema.safeParse(req.params);
      if (!applicationIdParsed.success) {
        throw ValidationError.fromZod(applicationIdParsed.error);
      }

      const statusParsed = applicationStatusSchema.safeParse(req.body);
      if (!statusParsed.success) {
        throw ValidationError.fromZod(statusParsed.error);
      }

      const application = await service.updateStatus({
        userId,
        applicationId: applicationIdParsed.data.id,
        status: statusParsed.data.status,
      });

      return sendSuccess(
        res,
        { application },
        "application status updated successfully",
        200,
      );
    },

    setArchived: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParsed = applicationIdSchema.safeParse(req.params);
      if (!applicationIdParsed.success) {
        throw ValidationError.fromZod(applicationIdParsed.error);
      }

      const archiveParsed = applicationArchiveSchema.safeParse(req.body);
      if (!archiveParsed.success) {
        throw ValidationError.fromZod(archiveParsed.error);
      }

      const application = await service.setArchived({
        userId,
        applicationId: applicationIdParsed.data.id,
        isArchived: archiveParsed.data.isArchived,
      });

      return sendSuccess(
        res,
        { application },
        archiveParsed.data.isArchived
          ? "application archived successfully"
          : "application unarchived successfully",
        200,
      );
    },

    deleteAnApplication: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParsed = applicationIdSchema.safeParse(req.params);
      if (!applicationIdParsed.success) {
        throw ValidationError.fromZod(applicationIdParsed.error);
      }

      const deleted = await service.deleteAnApplication({
        userId,
        applicationId: applicationIdParsed.data.id,
      });

      return sendSuccess(
        res,
        { id: deleted.id },
        "application deleted successfully",
        200,
      );
    },

    getEvents: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const applicationIdParsed = applicationIdSchema.safeParse(req.params);
      if (!applicationIdParsed.success) {
        throw ValidationError.fromZod(applicationIdParsed.error);
      }

      const events = await service.getEvents({
        userId,
        applicationId: applicationIdParsed.data.id,
      });

      return sendSuccess(res, { events }, "events fetched", 200);
    },

    getStats: async (req: Request, res: Response) => {
      const { userId } = req;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const stats = await service.getStats({ userId });
      return sendSuccess(res, { stats }, "stats fetched", 200);
    },
  };
};

export type ApplicationHandler = ReturnType<typeof makeApplicationHandler>;
