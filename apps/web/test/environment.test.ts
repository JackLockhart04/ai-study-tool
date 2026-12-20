import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

async function loadEnvironment() {
  return import("../src/environment");
}

describe("frontend environment", () => {
  it("uses the configured development identity", async () => {
    const environment = await loadEnvironment();

    expect(environment.authenticationMode).toBe("development");
    expect(environment.apiUrl).toBe("/api");
    expect(environment.getDevelopmentUserId()).toBe(
      "00000000-0000-4000-8000-000000000001",
    );
  });

  it("requires a development identity in development mode", async () => {
    vi.stubEnv("VITE_DEVELOPMENT_USER_ID", "");
    const environment = await loadEnvironment();

    expect(() => environment.getDevelopmentUserId()).toThrow(
      "VITE_DEVELOPMENT_USER_ID is required in development mode",
    );
  });

  it.each([
    ["development authentication", "VITE_AUTH_MODE", "development"],
    ["a cross-origin API URL", "VITE_API_URL", "https://api.example.com"],
    [
      "a development user ID",
      "VITE_DEVELOPMENT_USER_ID",
      "00000000-0000-4000-8000-000000000001",
    ],
    ["a development proxy", "VITE_PROXY_TARGET", "http://127.0.0.1:3000"],
  ])("rejects %s in production", async (_case, name, value) => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("VITE_AUTH_MODE", "clerk");
    vi.stubEnv("VITE_API_URL", "/api");
    vi.stubEnv("VITE_DEVELOPMENT_USER_ID", "");
    vi.stubEnv("VITE_PROXY_TARGET", "");
    vi.stubEnv(name, value);

    await expect(loadEnvironment()).rejects.toThrow();
  });
});
