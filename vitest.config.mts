import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      VITE_AUTH_MODE: "development",
      VITE_DEVELOPMENT_USER_ID: "00000000-0000-4000-8000-000000000001",
    },
    include: [
      "apps/*/src/**/*.test.{ts,tsx}",
      "apps/*/test/**/*.test.{ts,tsx}",
      "packages/*/src/**/*.test.{ts,tsx}",
      "packages/*/test/**/*.test.{ts,tsx}",
    ],
  },
});
