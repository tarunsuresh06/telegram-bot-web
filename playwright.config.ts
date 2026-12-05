import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3200);
const baseURL = `http://localhost:${port}`;

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgresql://postgres:pw@127.0.0.1:55432/telegram_bot_e2e";
export const E2E_FILES_ROOT = path.resolve(".e2e/files");

export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 240_000,
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // A fresh database first: the server refuses to start without the schema.
    command: "node test/e2e/prepare.mjs && pnpm build && scripts/start-standalone.sh",
    url: `${baseURL}/login`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      FILES_ROOT: E2E_FILES_ROOT,
      SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234567",
      BOT_TOKEN: "",
      INSECURE_COOKIES: "1",
      PORT: String(port),
      HOSTNAME: "localhost",
    },
  },
});
