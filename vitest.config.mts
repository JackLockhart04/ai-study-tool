import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      VITE_AUTH_MODE: "development",
    },
    include: [
      "apps/*/src/**/*.test.{ts,tsx}",
      "apps/*/test/**/*.test.{ts,tsx}",
      "packages/*/src/**/*.test.{ts,tsx}",
      "packages/*/test/**/*.test.{ts,tsx}",
    ],
  },
});
