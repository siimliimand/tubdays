import { defineConfig } from "drizzle-kit";

// Only generates SQL. Migrations are applied with `wrangler d1 migrations apply DB` (see docs/setup.md).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./migrations",
});
