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
    });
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
