import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const app = buildApp();

try {
  const config = loadConfig();
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error({ err: error }, "Server failed to start");
  process.exitCode = 1;
  await app.close();
}
