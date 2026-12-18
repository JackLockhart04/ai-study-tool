import { defineConfig, devices } from "@playwright/test";
import { e2eEnvironment } from "./e2e/environment";

const webUrl = `http://127.0.0.1:${e2eEnvironment.webPort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `pnpm --filter @ai-study-tool/web exec vite --host 127.0.0.1 --port ${e2eEnvironment.webPort}`,
    url: webUrl,
    env: {
      VITE_AUTH_MODE: "development",
      VITE_PROXY_TARGET: `http://127.0.0.1:${e2eEnvironment.serverPort}`,
      VITE_DEVELOPMENT_USER_ID: "00000000-0000-4000-8000-000000000001",
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
