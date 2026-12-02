import type { DB } from "../../prisma/db.js";
import type { AuthMiddleware } from "../auth/auth.middleware.js";
import { makeApplicationHandler } from "./application.handler.js";
import { makeApplicationRepository } from "./application.repository.js";
import { makeApplicationRoute } from "./application.route.js";
import { makeApplicationService } from "./application.service.js";

export const makeApplicationModule = ({
  db,
  authMiddleware,
}: {
  db: DB;
  authMiddleware: AuthMiddleware;
}) => {
  const repository = makeApplicationRepository(db);
  const service = makeApplicationService(repository);
  const handler = makeApplicationHandler(service);
  const router = makeApplicationRoute({
    handler,
    authMiddleware,
  });
  return router;
};
