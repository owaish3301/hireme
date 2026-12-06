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

  // counts for the dashboard; must be registered before "/:id",
  // otherwise "stats" would be matched as an id
  applicationRouter.get("/stats", authMiddleware.requireAuth, handler.getStats);

  // get one application by id
  applicationRouter.get(
    "/:id",
    authMiddleware.requireAuth,
    handler.getAnApplication,
  );

  // status timeline of an application
  applicationRouter.get(
    "/:id/events",
    authMiddleware.requireAuth,
    handler.getEvents,
  );

  // update an application
  applicationRouter.patch(
    "/:id",
    authMiddleware.requireAuth,
    handler.updateAnApplication,
  );

  // change status (records a STATUS_CHANGED event)
  applicationRouter.patch(
    "/:id/status",
    authMiddleware.requireAuth,
    handler.updateStatus,
  );

  // archive / unarchive
  applicationRouter.patch(
    "/:id/archive",
    authMiddleware.requireAuth,
    handler.setArchived,
  );

  // delete an application
  applicationRouter.delete(
    "/:id",
    authMiddleware.requireAuth,
    handler.deleteAnApplication,
  );

  return applicationRouter;
};

export type ApplicationRoute = ReturnType<typeof makeApplicationRoute>;
