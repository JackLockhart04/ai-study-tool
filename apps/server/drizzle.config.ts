import { defineConfig } from "drizzle-kit";
import { getMigrationDatabaseUrl } from "./migration-config.js";

const databaseUrl = getMigrationDatabaseUrl();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: databaseUrl,
  },
});
