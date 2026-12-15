import { loadConfig } from "../config.js";
import { createDatabase } from "./client.js";
import { collections, users } from "./schema.js";

const developmentUsers = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    displayName: "Development User One",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    displayName: "Development User Two",
  },
] as const;

const config = loadConfig();

if (config.NODE_ENV === "production") {
  throw new Error("Development users cannot be seeded in production");
}

const database = createDatabase(config.DATABASE_URL);

try {
  await database.db
    .insert(users)
    .values([...developmentUsers])
    .onConflictDoNothing();

  await database.db
    .insert(collections)
    .values(
      developmentUsers.map((user) => ({
        userId: user.id,
        name: "General",
        isGeneral: true,
      })),
    )
    .onConflictDoNothing();

  console.log(`Ensured ${developmentUsers.length} development users exist.`);
} finally {
  await database.close();
}
