import { describe, expect, it } from "vitest";
import { getMigrationDatabaseUrl } from "../migration-config.js";

const localUrl =
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";
const hostedUrl =
  "postgresql://neondb_owner:secret@example.neon.tech/neondb?sslmode=require";

describe("database migration configuration", () => {
  it("uses DATABASE_URL for local migrations", () => {
    expect(getMigrationDatabaseUrl({ DATABASE_URL: localUrl })).toBe(localUrl);
  });

  it.each([{ NODE_ENV: "production" }, { RENDER: "true" }])(
    "requires the separate hosted migration URL for $NODE_ENV$RENDER",
    (environment) => {
      expect(() =>
        getMigrationDatabaseUrl({
          ...environment,
          DATABASE_URL: localUrl,
        }),
      ).toThrow("MIGRATION_DATABASE_URL is required");
    },
  );

  it("accepts a direct TLS connection for hosted migrations", () => {
    expect(
      getMigrationDatabaseUrl({
        NODE_ENV: "production",
        MIGRATION_DATABASE_URL: hostedUrl,
      }),
    ).toBe(hostedUrl);
  });

  it.each([
    [
      "a pooled connection",
      "postgresql://owner:secret@example-pooler.neon.tech/neondb?sslmode=require",
      "direct, non-pooled",
    ],
    [
      "an unencrypted connection",
      "postgresql://owner:secret@example.neon.tech/neondb",
      "must require TLS",
    ],
    ["an invalid URL", "not-a-url", "valid PostgreSQL URL"],
    ["a non-PostgreSQL URL", "https://example.com", "postgres protocol"],
  ])("rejects %s for hosted migrations", (_case, value, message) => {
    expect(() =>
      getMigrationDatabaseUrl({
        NODE_ENV: "production",
        MIGRATION_DATABASE_URL: value,
      }),
    ).toThrow(message);
  });
});
