import { describe, expect, it } from "vitest";
import {
  defaultAttachmentMaximumSizeBytes,
  loadConfig,
} from "../src/config.js";

const requiredEnvironment = {
  DATABASE_URL:
    "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool",
};

const s3Environment = {
  ATTACHMENT_STORAGE_PROVIDER: "s3",
  ATTACHMENT_STORAGE_BUCKET: "attachments",
  AWS_ENDPOINT_URL_S3: "https://example.storage.neon.tech",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "access-key-id",
  AWS_SECRET_ACCESS_KEY: "secret-access-key",
};

describe("server configuration", () => {
  it("uses development defaults", () => {
    expect(loadConfig(requiredEnvironment)).toEqual({
      NODE_ENV: "development",
      HOST: "0.0.0.0",
      PORT: 3000,
      DATABASE_URL: requiredEnvironment.DATABASE_URL,
      ATTACHMENT_STORAGE_PROVIDER: "local",
      ATTACHMENT_STORAGE_PATH: "./data/attachments",
      ATTACHMENT_MAX_SIZE_BYTES: defaultAttachmentMaximumSizeBytes,
      AUTH_MODE: "development",
      CLERK_AUTHORIZED_PARTIES: [],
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
      ATTACHMENT_STORAGE_PROVIDER: "local",
      ATTACHMENT_STORAGE_PATH: "./custom-attachments",
      ATTACHMENT_MAX_SIZE_BYTES: 4096,
      AUTH_MODE: "development",
      CLERK_AUTHORIZED_PARTIES: [],
    });
  });

  it("validates and normalizes Clerk authentication settings", () => {
    expect(
      loadConfig({
        ...requiredEnvironment,
        ...s3Environment,
        NODE_ENV: "production",
        CLERK_PUBLISHABLE_KEY: "pk_test_example",
        CLERK_SECRET_KEY: "sk_test_example",
        CLERK_AUTHORIZED_PARTIES:
          "https://study-tool.onrender.com, https://study-tool.onrender.com",
      }),
    ).toMatchObject({
      AUTH_MODE: "clerk",
      CLERK_AUTHORIZED_PARTIES: ["https://study-tool.onrender.com"],
    });
  });

  it("validates S3 attachment storage settings", () => {
    expect(
      loadConfig({
        ...requiredEnvironment,
        ...s3Environment,
      }),
    ).toMatchObject(s3Environment);
  });

  it.each([
    [
      "local attachment storage in production",
      {
        NODE_ENV: "production",
        CLERK_PUBLISHABLE_KEY: "pk_test_example",
        CLERK_SECRET_KEY: "sk_test_example",
        CLERK_AUTHORIZED_PARTIES: "https://study-tool.onrender.com",
      },
    ],
    ["missing S3 settings", { ATTACHMENT_STORAGE_PROVIDER: "s3" }],
    [
      "an invalid S3 endpoint",
      { ...s3Environment, AWS_ENDPOINT_URL_S3: "not-a-url" },
    ],
  ])("rejects %s", (_case, override) => {
    expect(() => loadConfig({ ...requiredEnvironment, ...override })).toThrow(
      "Invalid environment configuration",
    );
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
