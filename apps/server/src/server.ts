import { eq, sql } from "drizzle-orm";
import { buildApp } from "./app.js";
import { createLocalAttachmentStorage } from "./attachments/storage.js";
import { loadConfig } from "./config.js";
import { createCollectionService } from "./collections/service.js";
import { createDatabase } from "./db/client.js";
import { users } from "./db/schema.js";
import { createNoteService } from "./notes/service.js";

const config = loadConfig();
const database = createDatabase(config.DATABASE_URL);
const attachmentStorage = createLocalAttachmentStorage(
  config.ATTACHMENT_STORAGE_PATH,
  config.ATTACHMENT_MAX_SIZE_BYTES,
);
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
  noteService: createNoteService(database.db, attachmentStorage),
  collectionService: createCollectionService(database.db, attachmentStorage),
  attachmentMaximumSizeBytes: config.ATTACHMENT_MAX_SIZE_BYTES,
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
