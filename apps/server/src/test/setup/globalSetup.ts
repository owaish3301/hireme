// runs once before the whole test run: migrate the test database to the
// current schema. the database itself comes from the `db-test` service.
import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "./testEnv.js";

export default function setup() {
  try {
    execSync(`pnpm exec prisma db migrate --db "${TEST_DATABASE_URL}" --yes --quiet`, {
      stdio: "inherit",
    });
  } catch (err) {
    throw new Error(
      `could not migrate the test database at ${TEST_DATABASE_URL}. ` +
        "is it running? (docker compose up -d db-test)",
      { cause: err },
    );
  }
}
