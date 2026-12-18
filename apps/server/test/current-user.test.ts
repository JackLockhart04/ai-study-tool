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

function createDevelopmentApp() {
  const users = new Map([firstUser, secondUser].map((user) => [user.id, user]));
  const app = buildApp(
    {
      currentUserContext: {
        mode: "development",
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

function createHostedApp(authentication: {
  subject: string | null;
  authorizedParty?: string;
}) {
  const app = buildApp(
    {
      currentUserContext: {
        mode: "clerk",
        authorizedParties: ["https://study-tool.onrender.com"],
        getHostedAuthentication: () => authentication,
        resolveHostedUser: async (subject) =>
          subject === "clerk-user-one"
            ? firstUser
            : Promise.reject(
                Object.assign(new Error("Account access is disabled"), {
                  statusCode: 403,
                }),
              ),
      },
    },
    { logger: false },
  );
  app.post("/protected", (request) => requireCurrentUser(request));
  return app;
}

describe("development user context", () => {
  it("keeps the health endpoint public", async () => {
    const response = await createDevelopmentApp().inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
  });

  it("derives the current user from the header instead of the body", async () => {
    const response = await createDevelopmentApp().inject({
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
    const response = await createDevelopmentApp().inject({
      method: "POST",
      url: "/protected",
      ...(userId ? { headers: { "x-development-user-id": userId } } : {}),
    });

    expect(response.statusCode).toBe(statusCode);
  });

  it("rejects the development identity mechanism in Clerk mode", async () => {
    const app = buildApp(
      {
        currentUserContext: {
          mode: "clerk",
          getHostedAuthentication: () => ({ subject: null }),
          resolveHostedUser: async () => firstUser,
        },
      },
      { logger: false },
    );
    app.post("/protected", (request) => requireCurrentUser(request));

    const response = await app.inject({
      method: "POST",
      url: "/protected",
      headers: { "x-development-user-id": firstUser.id },
    });

    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("resolves the internal user from a verified hosted subject", async () => {
    const app = createHostedApp({
      subject: "clerk-user-one",
      authorizedParty: "https://study-tool.onrender.com",
    });
    const response = await app.inject({ method: "POST", url: "/protected" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(firstUser);
    await app.close();
  });

  it.each([
    ["a missing session", { subject: null }, 401],
    [
      "an unauthorized origin",
      { subject: "clerk-user-one", authorizedParty: "https://attacker.test" },
      401,
    ],
    [
      "a disabled hosted user",
      {
        subject: "disabled-clerk-user",
        authorizedParty: "https://study-tool.onrender.com",
      },
      403,
    ],
  ])("rejects %s", async (_case, authentication, statusCode) => {
    const app = createHostedApp(authentication);
    const response = await app.inject({ method: "POST", url: "/protected" });

    expect(response.statusCode).toBe(statusCode);
    await app.close();
  });
});
