import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/test/integration/**/*.test.ts"],
    globalSetup: ["src/test/setup/globalSetup.ts"],
    env: { NODE_ENV: "test" },
    // every file shares one test database; running files in parallel would let
    // one file's resetDb wipe rows another file's test is using
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
