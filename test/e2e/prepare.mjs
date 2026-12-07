// Run the backend migration command against a fresh, pre-created disposable database.
import { execFileSync } from "node:child_process";
import pg from "pg";

const { E2E_DATABASE_URL: url, TEST_MIGRATION_PYTHON: python } = process.env;
if (!url || !python) throw new Error("Set E2E_DATABASE_URL and TEST_MIGRATION_PYTHON.");
const database = new URL(url);
if (!["127.0.0.1", "localhost", "[::1]"].includes(database.hostname) ||
    !/^\/[a-z0-9_]+_e2e$/.test(database.pathname)) {
  throw new Error("Use a disposable loopback database whose name ends in _e2e.");
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const result = await client.query("SELECT count(*) FROM pg_tables WHERE schemaname = 'public'");
  if (result.rows[0].count !== "0") throw new Error("The E2E database must start empty.");
} finally {
  await client.end();
}

execFileSync(python, ["-I", "-m", "telegram_backend.migrate"], {
  env: { ...process.env, MIGRATION_DATABASE_URL: url },
  stdio: "inherit",
});
const migrated = new pg.Client({ connectionString: url });
await migrated.connect();
try {
  const { rows } = await migrated.query("SELECT version_num FROM alembic_version");
  if (rows.length !== 1 || rows[0].version_num !== "0005") {
    throw new Error("The installed backend must migrate the fixture to revision 0005.");
  }
} finally {
  await migrated.end();
}
