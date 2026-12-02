import { execSync } from "node:child_process";

// Applies the Prisma migrations to the test database once before the run.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5487/iq_tasks_test";

  // The API tests truncate the tasks table, so never point them at a real database.
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error(`Refusing to run tests against "${url}": the database name must contain "test".`);
  }

  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
}
