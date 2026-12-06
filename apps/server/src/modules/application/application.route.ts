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

  //create an application
  applicationRouter.post(
    "/",
    authMiddleware.requireAuth,
    handler.createApplication,
  );

  // get applications
  applicationRouter.get(
    "/",
    authMiddleware.requireAuth,
    handler.getApplications,
  );

  // get one application by id
  applicationRouter.get(
    "/:id",
    authMiddleware.requireAuth,
    handler.getAnApplication,
  );

  // update an application
  applicationRouter.patch(
    "/:id",
    authMiddleware.requireAuth,
    handler.updateAnApplication,
  );

  return applicationRouter;
};

export type ApplicationRoute = ReturnType<typeof makeApplicationRoute>;
