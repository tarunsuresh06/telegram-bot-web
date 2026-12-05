// Used only to introspect the shared database with `pnpm db:pull`.
// The bot repo owns the schema through Alembic. Never generate, push or migrate from here.
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./.drizzle-pull",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  tablesFilter: ["!alembic_version"],
  schemaFilter: ["public"],
});
