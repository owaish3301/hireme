import type { DB } from "../../prisma/db.js";
import { afterAll, beforeAll, describe, it } from "vitest";
import { makeTestApp, makeTestDb } from "../setup/helpers.js";
import request from "supertest";
import { UNREACHABLE_DATABASE_URL } from "../setup/testEnv.js";

describe("when db is up", () => {
  let db: DB;

  beforeAll(() => {
    db = makeTestDb();
  });

  afterAll(async () => {
    await db.close();
  });

  it("returns 200", async () => {
    const app = makeTestApp({ db });
    await request(app).get("/api/health").expect(200);
  });
});

describe("when db is down", () => {
  let db: DB;

  beforeAll(() => {
    db = makeTestDb(UNREACHABLE_DATABASE_URL);
  });

  afterAll(async () => {
    await db.close();
  });

  it("returns 500", async () => {
    const app = makeTestApp({ db });
    await request(app).get("/api/health").expect(500);
  });
});
