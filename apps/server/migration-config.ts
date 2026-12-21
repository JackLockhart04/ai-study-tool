const postgresProtocols = new Set(["postgres:", "postgresql:"]);
const secureSslModes = new Set(["require", "verify-ca", "verify-full"]);

export function getMigrationDatabaseUrl(
  environment: NodeJS.ProcessEnv = process.env,
): string {
  const isHosted =
    environment.NODE_ENV === "production" || environment.RENDER === "true";
  const variableName = isHosted ? "MIGRATION_DATABASE_URL" : "DATABASE_URL";
  const value = environment[variableName];

  if (!value) {
    throw new Error(`${variableName} is required to run database migrations`);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL URL`);
  }

  if (!postgresProtocols.has(url.protocol)) {
    throw new Error(`${variableName} must use the postgres protocol`);
  }

  if (isHosted) {
    if (url.hostname.includes("-pooler")) {
      throw new Error(
        "MIGRATION_DATABASE_URL must use a direct, non-pooled database connection",
      );
    }

    if (!secureSslModes.has(url.searchParams.get("sslmode") ?? "")) {
      throw new Error("MIGRATION_DATABASE_URL must require TLS");
    }
  }

  return value;
}
