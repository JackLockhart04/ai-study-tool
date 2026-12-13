import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { requireCurrentUser } from "../src/current-user.js";

const firstUser = {
  id: "00000000-0000-4000-8000-000000000001",
  displayName: "Development User One",
};

const secondUser = {
  id: "00000000-0000-4000-8000-000000000002",
  displayName: "Development User Two",
};

function createApp(nodeEnv: "development" | "production" = "development") {
  const users = new Map([firstUser, secondUser].map((user) => [user.id, user]));
  const app = buildApp(
    {
      currentUserContext: {
        nodeEnv,
        findUserById: async (id) => users.get(id),
      },
    },
    { logger: false },
  );

  app.post<{ Body: { userId?: string } }>("/protected", (request) =>
    requireCurrentUser(request),
  );

  return app;
}

describe("development user context", () => {
  it("keeps the health endpoint public", async () => {
    const response = await createApp().inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
  });

  it("derives the current user from the header instead of the body", async () => {
    const response = await createApp().inject({
      method: "POST",
      url: "/protected",
      headers: { "x-development-user-id": firstUser.id },
      payload: { userId: secondUser.id },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(firstUser);
  });

  it.each([
    ["a missing header", undefined, 401],
    ["a malformed header", "not-a-uuid", 400],
    ["an unknown user", "00000000-0000-4000-8000-000000000099", 401],
  ])("rejects %s", async (_case, userId, statusCode) => {
    const response = await createApp().inject({
      method: "POST",
      url: "/protected",
      ...(userId ? { headers: { "x-development-user-id": userId } } : {}),
    });

    expect(response.statusCode).toBe(statusCode);
  });

  it("rejects the development identity mechanism in production", async () => {
    const response = await createApp("production").inject({
      method: "POST",
      url: "/protected",
      headers: { "x-development-user-id": firstUser.id },
    });

    expect(response.statusCode).toBe(401);
  });
});
