import { Router } from "express";
import type { MailHandler } from "./mail.controller.js";
import type { AuthMiddleware } from "../auth/auth.middleware.js";

export const makeMailRoute = ({
  handler,
  authMiddleware,
}: {
  handler: MailHandler;
  authMiddleware: AuthMiddleware;
}) => {
  const router: Router = Router();

  router.get("/", authMiddleware.requireAuth, handler.getEmails);
  router.get(
    "/google/connect",
    authMiddleware.requireAuth,
    handler.connectGoogle,
  );
  router.get("/google/callback", handler.googleCallback);

  return router;
};
