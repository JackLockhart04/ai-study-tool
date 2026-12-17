import { describe, expect, it } from "vitest";
import {
  defaultAttachmentMaximumSizeBytes,
  loadConfig,
} from "../src/config.js";

const requiredEnvironment = {
  DATABASE_URL:
    "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool",
};

describe("server configuration", () => {
  it("uses development defaults", () => {
    expect(loadConfig(requiredEnvironment)).toEqual({
      NODE_ENV: "development",
      HOST: "0.0.0.0",
      PORT: 3000,
      DATABASE_URL: requiredEnvironment.DATABASE_URL,
      ATTACHMENT_STORAGE_PATH: "./data/attachments",
      ATTACHMENT_MAX_SIZE_BYTES: defaultAttachmentMaximumSizeBytes,
      AUTH_MODE: "development",
      CLERK_AUTHORIZED_PARTIES: [],
      HOSTED_AUTH_ALLOWED_EMAILS: [],
    });
  });

  it("allows every server setting to be configured", () => {
    const config = loadConfig({
      ...requiredEnvironment,
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: "4000",
      ATTACHMENT_MAX_SIZE_BYTES: "4096",
      ATTACHMENT_STORAGE_PATH: "./custom-attachments",
    });

    expect(config).toEqual({
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: 4000,
      DATABASE_URL: requiredEnvironment.DATABASE_URL,
      ATTACHMENT_STORAGE_PATH: "./custom-attachments",
      ATTACHMENT_MAX_SIZE_BYTES: 4096,
      AUTH_MODE: "development",
      CLERK_AUTHORIZED_PARTIES: [],
      HOSTED_AUTH_ALLOWED_EMAILS: [],
    });
  });

  it("validates and normalizes Clerk authentication settings", () => {
    expect(
      loadConfig({
        ...requiredEnvironment,
        NODE_ENV: "production",
        CLERK_PUBLISHABLE_KEY: "pk_test_example",
        CLERK_SECRET_KEY: "sk_test_example",
        CLERK_AUTHORIZED_PARTIES:
          "https://study-tool.onrender.com, https://study-tool.onrender.com",
        HOSTED_AUTH_ALLOWED_EMAILS: " Owner@Example.com,friend@example.com ",
      }),
    ).toMatchObject({
      AUTH_MODE: "clerk",
      CLERK_AUTHORIZED_PARTIES: ["https://study-tool.onrender.com"],
      HOSTED_AUTH_ALLOWED_EMAILS: ["owner@example.com", "friend@example.com"],
    });
  });

  it.each([
    [
      "development auth in production",
      { NODE_ENV: "production", AUTH_MODE: "development" },
    ],
    ["a missing Clerk publishable key", { AUTH_MODE: "clerk" }],
    [
      "an invalid authorized party",
      {
        AUTH_MODE: "clerk",
        CLERK_PUBLISHABLE_KEY: "pk_test_example",
        CLERK_SECRET_KEY: "sk_test_example",
        CLERK_AUTHORIZED_PARTIES: "not-a-url",
        HOSTED_AUTH_ALLOWED_EMAILS: "owner@example.com",
      },
    ],
    [
      "an invalid allowlist email",
      {
        AUTH_MODE: "clerk",
        CLERK_PUBLISHABLE_KEY: "pk_test_example",
        CLERK_SECRET_KEY: "sk_test_example",
        CLERK_AUTHORIZED_PARTIES: "http://localhost:5173",
        HOSTED_AUTH_ALLOWED_EMAILS: "not-an-email",
      },
    ],
  ])("rejects %s", (_case, override) => {
    expect(() => loadConfig({ ...requiredEnvironment, ...override })).toThrow(
      "Invalid environment configuration",
    );
  });

  it.each([
    ["a missing database URL", { DATABASE_URL: undefined }],
    ["an invalid database URL", { DATABASE_URL: "not-a-url" }],
    ["an invalid environment", { NODE_ENV: "staging" }],
    ["an empty host", { HOST: "" }],
    ["a zero port", { PORT: "0" }],
    ["an out-of-range port", { PORT: "65536" }],
    ["a nonnumeric port", { PORT: "http" }],
    ["an empty attachment path", { ATTACHMENT_STORAGE_PATH: "" }],
    ["a zero upload limit", { ATTACHMENT_MAX_SIZE_BYTES: "0" }],
    [
      "an out-of-range upload limit",
      { ATTACHMENT_MAX_SIZE_BYTES: "2147483648" },
    ],
  ])("rejects %s", (_case, override) => {
    expect(() =>
      loadConfig({
        ...requiredEnvironment,
        ...override,
      }),
    ).toThrow("Invalid environment configuration");
  });
});
