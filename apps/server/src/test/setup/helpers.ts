import type { Config } from "../../config/env.js";
import { makeApp, makeExternal, type External } from "../../app.js";
import { makeLogger } from "../../lib/logger.js";
import { makeDb, type DB } from "../../prisma/db.js";
import { TEST_DATABASE_URL } from "./testEnv.js";

// a full, valid config with fake values; never touches env.ts or .env
export const makeTestConfig = (overrides: Partial<Config> = {}): Config => ({
  PORT: 0,
  DSN: TEST_DATABASE_URL,
  NODE_ENV: "test",
  CORS_ORIGIN: ["http://localhost:5173"],
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  BASE_API_URL: "http://localhost:3000",
  FRONTEND_URL: "http://localhost:5173",
  JWT_SECRET: "test-jwt-secret-that-is-at-least-32-bytes-long",
  TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
  ...overrides,
});

export const makeTestDb = (url: string = TEST_DATABASE_URL): DB => makeDb(url);

// the real app, wired to the given db, with a silent logger.
// `fakes` replaces only the external services you pass; the rest stay real
export const makeTestApp = ({
  db,
  config = makeTestConfig(),
  fakes = {},
}: {
  db: DB;
  config?: Config;
  fakes?: Partial<External>;
}) =>
  makeApp({
    db,
    config,
    logger: makeLogger("test"),
    external: { ...makeExternal(config), ...fakes },
  });

// wipe all rows between tests so each one starts from an empty database.
// add new tables here as the schema grows.
export const resetDb = async (db: DB) => {
  await db.execute(
    db.raw.sql`TRUNCATE TABLE "Session", "User" RESTART IDENTITY CASCADE`
      .affectedCount()
      .build(),
  );
};
