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

export const makeApp = ({
  db,
  config,
  logger,
}: {
  db: DB;
  config: Config;
  logger: Logger;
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
  apiRouter.use("", makeHealthModule({ db }));
  const auth = makeAuthModule({ db, config });
  apiRouter.use("/auth", auth.router);

  app.use("/api", apiRouter);

  app.use(NotFoundHandler);
  app.use(GlobalErrorHandler);
  return app;
};
