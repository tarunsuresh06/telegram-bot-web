import { spawn } from "node:child_process";
import { cpSync } from "node:fs";

cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (/^(DATABASE_|MIGRATION_DATABASE_|E2E_DATABASE_|TEST_DATABASE_|S3_|MINIO_|BOT_TOKEN$|FILES_ROOT$|DATA_DIR$)/.test(key)) {
    delete env[key];
  }
}
const panel = spawn(process.execPath, [".next/standalone/server.js"], { env, stdio: "inherit" });
panel.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => panel.kill(signal));
