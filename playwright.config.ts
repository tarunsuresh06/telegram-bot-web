import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3200);
const baseURL = `http://127.0.0.1:${port}`;

export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL;

export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 240_000,
  use: { baseURL, channel: process.env.E2E_BROWSER_CHANNEL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build && node test/e2e/start.mjs",
    url: `${baseURL}/health/ready`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    env: {
      SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234567",
      INSECURE_COOKIES: "1",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
    },
  },
});
