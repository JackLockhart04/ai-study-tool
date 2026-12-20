import { describe, expect, it } from "vitest";
import { assertDevelopmentSeedAllowed } from "../src/db/seed-guard.js";

describe("development seed guard", () => {
  it.each([
    ["production", { NODE_ENV: "production" }],
    ["Render", { NODE_ENV: "development", RENDER: "true" }],
  ])("rejects seeding in %s", (_case, environment) => {
    expect(() => assertDevelopmentSeedAllowed(environment)).toThrow(
      "Development users cannot be seeded",
    );
  });

  it.each([{ NODE_ENV: "development" }, { NODE_ENV: "test" }])(
    "allows seeding with $NODE_ENV configuration",
    (environment) => {
      expect(() => assertDevelopmentSeedAllowed(environment)).not.toThrow();
    },
  );
});
