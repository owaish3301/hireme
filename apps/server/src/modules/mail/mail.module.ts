import type { AuthClient } from "../../lib/auth.google.js";
import type { DB } from "../../prisma/db.js";
import { makeMailRepository } from "./mail.repository.js";
import { makeMailService } from "./mail.service.js";
import type { Config } from "../../config/env.js";
import { makeMailHandler } from "./mail.controller.js";
import { makeMailRoute } from "./mail.route.js";
import type { AuthMiddleware } from "../auth/auth.middleware.js";
import { makeOauthCookieOptions } from "../auth/auth.constant.js";

export const makeMailModule = ({
  db,
  googleMailClient,
  config,
  authMiddleware,
}: {
  db: DB;
  googleMailClient: AuthClient;
  config: Pick<Config, "JWT_SECRET" | "FRONTEND_URL" | "NODE_ENV">;
  authMiddleware: AuthMiddleware;
}) => {
  const repository = makeMailRepository(db);
  const service = makeMailService({
    repository,
    googleMailClient: googleMailClient.googleAuthClient,
    JWT_SECRET: config.JWT_SECRET,
  });

  const oauthCookieOptions = {
    ...makeOauthCookieOptions(config.NODE_ENV),
    path: "/api/mails/google",
  };

  const handler = makeMailHandler({
    service,
    FRONTEND_URL: config.FRONTEND_URL,
    oauthCookieOptions,
  });

  const router = makeMailRoute({ handler, authMiddleware });

  return router;
};
