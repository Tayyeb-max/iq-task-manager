import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Empty fallback keeps `prisma generate` working when no database is configured (CI lint/build).
    url: process.env.DATABASE_URL ?? "",
  },
});
