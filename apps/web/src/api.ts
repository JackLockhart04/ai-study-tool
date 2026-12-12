import type { HealthResponse } from "@ai-study-tool/shared";
import { parseHealthResponse } from "./contracts";

const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiUrl}/health`);

  if (!response.ok) {
    throw new Error(`Health request failed with status ${response.status}`);
  }

  return parseHealthResponse(await response.json());
}
