import { config } from "dotenv";
import { defineConfig } from "vitest/config";

// Tests use their own database (.env.test), never the development one
const testEnv = config({ path: ".env.test", quiet: true }).parsed ?? {};

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: ["./tests/global-setup.ts"],
    // The integration tests share one database, so files run one after another
    fileParallelism: false,
    hookTimeout: 30_000,
    testTimeout: 15_000,
  },
});