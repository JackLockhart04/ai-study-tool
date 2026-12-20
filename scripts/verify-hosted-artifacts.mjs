import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const webOutput = join(root, "apps", "web", "dist");
const serverOutput = join(root, "apps", "server", "dist");

const frontendEnvironment = {
  ...process.env,
  VITE_API_URL: "/api",
  VITE_AUTH_MODE: "clerk",
  VITE_CLERK_PUBLISHABLE_KEY: "pk_test_hosted_artifact_verification",
};
delete frontendEnvironment.VITE_DEVELOPMENT_USER_ID;
delete frontendEnvironment.VITE_PROXY_TARGET;

function runPnpm(args, environment) {
  const command =
    process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "pnpm";
  const commandArguments =
    process.platform === "win32" ? ["/d", "/s", "/c", "pnpm", ...args] : args;

  execFileSync(command, commandArguments, {
    cwd: root,
    env: environment,
    stdio: "inherit",
  });
}

runPnpm(
  ["--filter", "@ai-study-tool/web...", "run", "build"],
  frontendEnvironment,
);
runPnpm(["--filter", "@ai-study-tool/server", "run", "build"], process.env);

const forbiddenValues = [
  "00000000-0000-4000-8000-000000000001",
  "00000000-0000-4000-8000-000000000002",
  "Development User One",
  "Development User Two",
  "ai_study_tool:ai_study_tool",
  "sk_test_hosted_artifact_verification",
  "artifact-secret-canary",
];

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

for (const path of [...filesUnder(webOutput), ...filesUnder(serverOutput)]) {
  if (!statSync(path).isFile()) continue;
  const contents = readFileSync(path);
  for (const forbiddenValue of forbiddenValues) {
    if (contents.includes(Buffer.from(forbiddenValue))) {
      throw new Error(`Hosted artifact contains forbidden value in ${path}`);
    }
  }
}

const seedEntryPoint = join(serverOutput, "db", "seed.js");
if (existsSync(seedEntryPoint)) {
  throw new Error(`Hosted server artifact contains ${seedEntryPoint}`);
}

console.log(
  "Hosted frontend and server artifacts exclude development identities, seed data, local database credentials, and secret canaries.",
);
