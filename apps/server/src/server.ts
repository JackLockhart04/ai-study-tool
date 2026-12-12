import { sql } from "drizzle-orm";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDatabase } from "./db/client.js";

const app = buildApp();

try {
  const config = loadConfig();
  const database = createDatabase(config.DATABASE_URL);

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
