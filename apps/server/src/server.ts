import { eq, sql } from "drizzle-orm";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDatabase } from "./db/client.js";
import { users } from "./db/schema.js";
import { createNoteService } from "./notes/service.js";

const config = loadConfig();
const database = createDatabase(config.DATABASE_URL);
const app = buildApp({
  currentUserContext: {
    nodeEnv: config.NODE_ENV,
    findUserById: async (id) => {
      const [user] = await database.db
        .select({ id: users.id, displayName: users.displayName })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      return user;
    },
  },
  noteService: createNoteService(database.db),
});

try {
  app.addHook("onClose", async () => {
    await database.close();
  });

  await database.db.execute(sql`select 1`);
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error({ err: error }, "Server failed to start");
  process.exitCode = 1;
  await app.close();
}
