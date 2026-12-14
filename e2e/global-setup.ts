import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));
const databaseUrl =
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:55432/ai_study_tool";
const composeEnvironment = {
  ...process.env,
  COMPOSE_PROJECT_NAME: "ai-study-tool-e2e",
  POSTGRES_PORT: "55432",
  SERVER_PORT: "3100",
};

function run(
  command: string,
  args: string[],
  environment = composeEnvironment,
) {
  execFileSync(command, args, {
    cwd: repositoryRoot,
    env: environment,
    stdio: "inherit",
  });
}

function compose(args: string[]) {
  run("docker", ["compose", ...args]);
}

function removeEnvironment() {
  compose(["down", "--volumes", "--remove-orphans"]);
}

export default function globalSetup() {
  try {
    compose(["up", "--detach", "--wait", "postgres"]);
    run(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["db:migrate"], {
      ...composeEnvironment,
      DATABASE_URL: databaseUrl,
    });
    run(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["db:seed"], {
      ...composeEnvironment,
      DATABASE_URL: databaseUrl,
      NODE_ENV: "test",
    });
    compose(["up", "--detach", "--build", "--wait", "server"]);
  } catch (error) {
    removeEnvironment();
    throw error;
  }

  return removeEnvironment;
}
