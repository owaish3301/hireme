import type { AuthClient } from "../../lib/auth.google.js";
import type { DB } from "../../prisma/db.js";
import { makeMailRepository } from "./mail.repository.js";
import { makeMailService } from "./mail.service.js";
import type { Config } from "../../config/env.js";
import { makeMailHandler } from "./mail.controller.js";
import { makeMailRoute } from "./mail.route.js";
import type { AuthMiddleware } from "../auth/auth.middleware.js";
import { makeOauthCookieOptions } from "../auth/auth.constant.js";
import { makeTokenCipher } from "../../lib/crypto.js";

export const makeMailModule = ({
  db,
  googleMailClient,
  config,
  authMiddleware,
}: {
  db: DB;
  googleMailClient: AuthClient;
  config: Pick<
    Config,
    | "JWT_SECRET"
    | "FRONTEND_URL"
    | "NODE_ENV"
    | "GOOGLE_CLIENT_ID"
    | "TOKEN_ENCRYPTION_KEY"
  >;
  authMiddleware: AuthMiddleware;
}) => {
  const repository = makeMailRepository(db);
  const tokenCipher = makeTokenCipher(config.TOKEN_ENCRYPTION_KEY);
  const service = makeMailService({
    repository,
    googleMailClient: googleMailClient.googleAuthClient,
    GOOGLE_CLIENT_ID: config.GOOGLE_CLIENT_ID,
    JWT_SECRET: config.JWT_SECRET,
    tokenCipher,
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
