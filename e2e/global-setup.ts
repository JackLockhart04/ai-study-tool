import { execFileSync } from "node:child_process";
import { e2eEnvironment } from "./environment";

const repositoryRoot = process.cwd();
const databaseUrl = `postgresql://ai_study_tool:ai_study_tool@127.0.0.1:${e2eEnvironment.postgresPort}/ai_study_tool`;
const composeEnvironment = {
  ...process.env,
  AUTH_MODE: "development",
  ATTACHMENT_STORAGE_PROVIDER: "local",
  COMPOSE_PROJECT_NAME: e2eEnvironment.composeProjectName,
  POSTGRES_PORT: String(e2eEnvironment.postgresPort),
  SERVER_PORT: String(e2eEnvironment.serverPort),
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

function pnpm(args: string[], environment: NodeJS.ProcessEnv) {
  if (process.platform === "win32") {
    run(
      process.env.ComSpec ?? "cmd.exe",
      ["/d", "/s", "/c", "pnpm", ...args],
      environment,
    );
    return;
  }

  run("pnpm", args, environment);
}

function removeEnvironment() {
  compose(["down", "--volumes", "--remove-orphans"]);
}

export default function globalSetup() {
  try {
    compose(["up", "--detach", "--wait", "postgres"]);
    pnpm(["db:migrate"], {
      ...composeEnvironment,
      DATABASE_URL: databaseUrl,
    });
    pnpm(["db:seed"], {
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
