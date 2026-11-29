import { config } from "./config/env.js";
import { makeDb } from "./prisma/db.js";
import { makeApp } from "./app.js";
import { makeLogger } from "./lib/logger.js";

const logger = makeLogger(config.NODE_ENV);
const db = makeDb(config.DSN);

const app = makeApp({ db, config, logger });

export const server = app.listen(config.PORT, () => {
  logger.info(`Server listening on port ${config.PORT}`);
});

// if graceful shutdown hasn't finished by then, give up and exit anyway
const SHUTDOWN_TIMEOUT_MS = 10_000;
let shuttingDown = false;

const shutdown = async (reason: string, exitCode: number) => {
  if (shuttingDown) return; // e.g. Ctrl+C pressed twice
  shuttingDown = true;
  logger.info({ reason }, "shutting down");

  const forceExit = setTimeout(() => {
    logger.error("graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref(); // don't keep the process alive just for this timer

  try {
    // stop accepting new connections; resolves once in-flight requests finish
    const closed = new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    // drop idle keep-alive sockets now so close() doesn't wait on them
    server.closeIdleConnections();
    await closed;
    await db.close();
    logger.info("shutdown complete");
    process.exit(exitCode);
  } catch (err) {
    logger.error({ err }, "error during shutdown");
    process.exit(1);
  }
};

process.on("SIGTERM", () => void shutdown("SIGTERM", 0));
process.on("SIGINT", () => void shutdown("SIGINT", 0));

// after one of these the process is in an unknown state: log and exit
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled promise rejection");
  void shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaught exception");
  void shutdown("uncaughtException", 1);
});
