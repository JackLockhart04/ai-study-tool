import { createHash } from "node:crypto";

const worktreeHash = createHash("sha256")
  .update(process.cwd())
  .digest("hex")
  .slice(0, 8);
const portOffset = Number.parseInt(worktreeHash.slice(0, 4), 16) % 1000;
const runId = (process.env.E2E_RUN_ID ?? worktreeHash)
  .toLowerCase()
  .replace(/[^a-z0-9_-]/g, "-");

function port(name: string, defaultValue: number) {
  const value = Number(process.env[name] ?? defaultValue);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error(`${name} must be a valid port number.`);
  }
  return value;
}

export const e2eEnvironment = {
  composeProjectName: `ai-study-tool-e2e-${runId}`,
  postgresPort: port("E2E_POSTGRES_PORT", 54_000 + portOffset),
  serverPort: port("E2E_SERVER_PORT", 31_000 + portOffset),
  webPort: port("E2E_WEB_PORT", 41_000 + portOffset),
};
