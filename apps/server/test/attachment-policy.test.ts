import { attachmentUploadPolicySchema } from "@ai-study-tool/shared";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

const developmentUser = {
  id: "00000000-0000-4000-8000-000000000001",
  displayName: "Development User One",
};

describe("attachment upload policy", () => {
  const app = buildApp(
    {
      currentUserContext: {
        mode: "development",
        findUserById: async (id) =>
          id === developmentUser.id ? developmentUser : undefined,
      },
      attachmentMaximumSizeBytes: 4096,
    },
    { logger: false },
  );

  afterAll(async () => {
    await app.close();
  });

  it("returns the configured limit and supported media types", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/attachments/policy",
      headers: { "x-development-user-id": developmentUser.id },
    });

    expect(response.statusCode).toBe(200);
    expect(attachmentUploadPolicySchema.parse(response.json())).toEqual({
      maxSizeBytes: 4096,
      mediaTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ],
    });
  });
});
