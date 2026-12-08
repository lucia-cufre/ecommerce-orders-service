import { execSync } from "node:child_process";
import { config } from "dotenv";

// Runs once before all tests: applies the migrations to the test database
export default function setup() {
  const testEnv = config({ path: ".env.test", quiet: true }).parsed ?? {};

  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, ...testEnv },
  });
}