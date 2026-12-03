import { Router } from "express";
import type { ApplicationHandler } from "./application.handler.js";
import type { AuthMiddleware } from "../auth/auth.middleware.js";

export const makeApplicationRoute = ({
  handler,
  authMiddleware,
}: {
  handler: ApplicationHandler;
  authMiddleware: AuthMiddleware;
}): Router => {
  const applicationRouter = Router();
  applicationRouter.post(
    "/",
    authMiddleware.requireAuth,
    handler.createApplication,
  );
  applicationRouter.get(
    "/",
    authMiddleware.requireAuth,
    handler.getApplications,
  );
  return applicationRouter;
};

export type ApplicationRoute = ReturnType<typeof makeApplicationRoute>;
