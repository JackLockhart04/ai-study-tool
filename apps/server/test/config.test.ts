import { describe, expect, it } from "vitest";
import {
  defaultAttachmentMaximumSizeBytes,
  loadConfig,
} from "../src/config.js";

const requiredEnvironment = {
  DATABASE_URL:
    "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool",
};

describe("attachment configuration", () => {
  it("uses the 25 MiB default upload limit", () => {
    expect(loadConfig(requiredEnvironment).ATTACHMENT_MAX_SIZE_BYTES).toBe(
      defaultAttachmentMaximumSizeBytes,
    );
  });

  it("allows the upload limit and storage path to be configured", () => {
    const config = loadConfig({
      ...requiredEnvironment,
      ATTACHMENT_MAX_SIZE_BYTES: "4096",
      ATTACHMENT_STORAGE_PATH: "./custom-attachments",
    });

    expect(config.ATTACHMENT_MAX_SIZE_BYTES).toBe(4096);
    expect(config.ATTACHMENT_STORAGE_PATH).toBe("./custom-attachments");
  });

  it("rejects an invalid upload limit", () => {
    expect(() =>
      loadConfig({
        ...requiredEnvironment,
        ATTACHMENT_MAX_SIZE_BYTES: "0",
      }),
    ).toThrow("Invalid environment configuration");
  });
});
