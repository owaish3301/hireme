// the `db-test` service in docker-compose.yaml. override with TEST_DATABASE_URL.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://test:test123@localhost:5433/hireme_test";

// a url where nothing listens, for "database is down" tests
export const UNREACHABLE_DATABASE_URL =
  "postgresql://nobody:nobody@127.0.0.1:1/nothing";
