import express, { type Express } from "express";
import { Router } from "express";
import {
  GlobalErrorHandler,
  NotFoundHandler,
} from "./modules/globals/handler.js";
import helmet from "helmet";
import cors from "cors";
import { makeHttpLogger } from "./lib/logger.js";
import type { Config } from "./config/env.js";
import { makeCorsOption } from "./modules/globals/corsConfig.js";
import cookieParser from "cookie-parser";
import { makeHealthModule } from "./modules/health/health.module.js";
import { makeAuthModule } from "./modules/auth/auth.module.js";
import type { DB } from "./prisma/db.js";
import type { Logger } from "pino";
import { makeAuthClient, type AuthClient } from "./lib/auth.google.js";
import { makeApplicationModule } from "./modules/application/application.module.js";
import { makeMailModule } from "./modules/mail/mail.module.js";

// third-party services the app talks to. tests swap these for fakes;
// add a field here for each new integration (email, storage, ...)
export type External = {
  googleAuth: AuthClient;
  googleMail: AuthClient;
};

// the real clients, built from config. the only place that knows how
export const makeExternal = (config: Config): External => ({
  googleAuth: makeAuthClient({ ...config, path: "auth" }),
  googleMail: makeAuthClient({ ...config, path: "mails" }),
});

export const makeApp = ({
  db,
  config,
  logger,
  external = makeExternal(config),
}: {
  db: DB;
  config: Config;
  logger: Logger;
  external?: External;
}): Express => {
  const app = express();
  const pinoApiLoggerConfig = makeHttpLogger(logger);
  const corsOptions = makeCorsOption(config.CORS_ORIGIN);
  app.use(pinoApiLoggerConfig);
  app.use(cors(corsOptions));
  app.use(helmet());
  app.use(express.json());
  app.use(cookieParser());

  const apiRouter = Router();
  const health = makeHealthModule({ db });
  apiRouter.use("", health);

  const auth = makeAuthModule({ db, config, authClient: external.googleAuth });
  apiRouter.use("/auth", auth.router);

  const application = makeApplicationModule({
    db,
    authMiddleware: auth.middleware,
  });
  apiRouter.use("/applications", application);

  const mail = makeMailModule({
    db,
    googleMailClient: external.googleMail,
    config,
    authMiddleware: auth.middleware,
  });
  apiRouter.use("/mails", mail);

  app.use("/api", apiRouter);

  app.use(NotFoundHandler);
  app.use(GlobalErrorHandler);
  return app;
};
