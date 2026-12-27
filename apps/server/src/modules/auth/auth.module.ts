import type { Config } from "../../config/env.js";
import type { DB } from "../../prisma/db.js";
import {
  makeOauthCookieOptions,
  makeRefreshCookieOptions,
} from "./auth.constant.js";
import type { AuthClient } from "../../lib/auth.google.js";
import { makeAuthHandler } from "./auth.handler.js";
import { makeAuthMiddleware } from "./auth.middleware.js";
import { makeAuthRepository } from "./auth.repository.js";
import { makeAuthRoute } from "./auth.route.js";
import { makeAuthService } from "./auth.service.js";

export const makeAuthModule = ({
  db,
  config,
  authClient,
}: {
  db: DB;
  config: Pick<
    Config,
    | "GOOGLE_CLIENT_ID"
    | "GOOGLE_CLIENT_SECRET"
    | "BASE_API_URL"
    | "JWT_SECRET"
    | "FRONTEND_URL"
    | "NODE_ENV"
  >;
  authClient: AuthClient;
}) => {
  const repository = makeAuthRepository(db);

  const service = makeAuthService({
    repository,
    googleAuthClient: authClient.googleAuthClient,
    GOOGLE_CLIENT_ID: config.GOOGLE_CLIENT_ID,
    JWT_SECRET: config.JWT_SECRET,
  });

  const oauthCookieOptions = makeOauthCookieOptions(config.NODE_ENV);
  const refreshCookieOptions = makeRefreshCookieOptions(config.NODE_ENV);
  const handler = makeAuthHandler({
    service,
    FRONTEND_URL: config.FRONTEND_URL,
    oauthCookieOptions,
    refreshCookieOptions,
  });

  const middleware = makeAuthMiddleware({ JWT_SECRET: config.JWT_SECRET });

  const router = makeAuthRoute({ handler, middleware });

  return { router, middleware };
};
