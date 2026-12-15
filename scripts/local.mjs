import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import process from "node:process";

const root = process.cwd();
const envPath = `${root}/.env`;
const exampleEnvPath = `${root}/.env.example`;
const command = process.argv[2];

function parseEnvironment(contents) {
  const values = {};

  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([^#\s=]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;

    const [, name, rawValue] = match;
    values[name] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }

  const environment = { ...values, ...process.env };
  for (const [name, value] of Object.entries(environment)) {
    environment[name] = value.replace(
      /\$\{([^}]+)\}/g,
      (_, referencedName) => environment[referencedName] ?? "",
    );
  }

  return environment;
}

function loadEnvironment({ create = false } = {}) {
  if (!existsSync(envPath) && create) {
    copyFileSync(exampleEnvPath, envPath);
    console.log("Created .env from .env.example.");
  }

  return existsSync(envPath)
    ? parseEnvironment(readFileSync(envPath, "utf8"))
    : process.env;
}

function run(program, args, options = {}) {
  const result = spawnSync(program, args, {
    cwd: root,
    env: options.env ?? process.env,
    encoding: options.capture ? "utf8" : undefined,
    stdio: options.capture ? "pipe" : "inherit",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (options.capture && result.stderr) process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }

  return options.capture ? result.stdout.trim() : "";
}

function dockerCompose(args, options = {}) {
  return run("docker", ["compose", ...args], options);
}

function pnpm(args, environment) {
  if (process.platform === "win32") {
    return run(
      process.env.ComSpec ?? "cmd.exe",
      ["/d", "/s", "/c", "pnpm", ...args],
      { env: environment },
    );
  }

  return run("pnpm", args, { env: environment });
}

function assertPrerequisites(environment) {
  const expectedNodeVersion = readFileSync(
    `${root}/.node-version`,
    "utf8",
  ).trim();
  if (process.version.slice(1) !== expectedNodeVersion) {
    throw new Error(
      `Node.js ${expectedNodeVersion} is required; found ${process.version.slice(1)}.`,
    );
  }

  const pnpmVersion =
    process.platform === "win32"
      ? run(
          process.env.ComSpec ?? "cmd.exe",
          ["/d", "/s", "/c", "pnpm", "--version"],
          { capture: true, env: environment },
        )
      : run("pnpm", ["--version"], { capture: true, env: environment });
  if (pnpmVersion !== "9.4.0") {
    throw new Error(`pnpm 9.4.0 is required; found ${pnpmVersion}.`);
  }

  run("docker", ["compose", "version"], { capture: true, env: environment });
}

function setup() {
  const environment = loadEnvironment({ create: true });
  assertPrerequisites(environment);
  dockerCompose(["up", "--detach", "--wait", "postgres"], { env: environment });
  pnpm(["db:migrate"], environment);
  pnpm(["db:seed"], environment);
  console.log("Local database is ready and seeded.");
  return environment;
}

function up() {
  const environment = setup();
  dockerCompose(["up", "--detach", "--build", "--wait", "server"], {
    env: environment,
  });
  console.log(
    `Backend is healthy at http://127.0.0.1:${environment.SERVER_PORT ?? "3000"}/health.`,
  );
}

async function status() {
  const environment = loadEnvironment();
  const runningServices = dockerCompose(
    ["ps", "--services", "--status", "running"],
    { capture: true, env: environment },
  )
    .split(/\r?\n/)
    .filter(Boolean);
  const healthUrl = `http://127.0.0.1:${environment.SERVER_PORT ?? "3000"}/health`;
  let backendHealthy = false;

  try {
    backendHealthy = (await fetch(healthUrl)).ok;
  } catch {
    // A stopped backend is a normal status result.
  }

  console.log(
    JSON.stringify(
      {
        postgres: runningServices.includes("postgres") ? "running" : "stopped",
        server: runningServices.includes("server") ? "running" : "stopped",
        backendHealthy,
        healthUrl,
      },
      null,
      2,
    ),
  );
}

function web() {
  const environment = loadEnvironment({ create: true });
  pnpm(
    ["--filter", "@ai-study-tool/web", "exec", "vite", "--host", "127.0.0.1"],
    environment,
  );
}

function down({ reset = false } = {}) {
  const environment = loadEnvironment();
  const args = ["down", "--remove-orphans"];
  if (reset) args.push("--volumes");
  dockerCompose(args, { env: environment });
  console.log(
    reset
      ? "Local data and services were removed."
      : "Local services stopped; data was preserved.",
  );
}

function verify() {
  const environment = loadEnvironment();
  for (const check of ["format:check", "lint", "typecheck", "test", "build"]) {
    pnpm([check], environment);
  }
}

try {
  switch (command) {
    case "setup":
      setup();
      break;
    case "up":
      up();
      break;
    case "status":
      await status();
      break;
    case "web":
      web();
      break;
    case "down":
      down();
      break;
    case "reset":
      down({ reset: true });
      break;
    case "verify":
      verify();
      break;
    default:
      console.error(
        "Usage: node scripts/local.mjs <setup|up|status|web|down|reset|verify>",
      );
      process.exit(1);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
