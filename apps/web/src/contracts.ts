import {
  healthResponseSchema,
  type HealthResponse,
} from "@ai-study-tool/shared";

export function parseHealthResponse(value: unknown): HealthResponse {
  return healthResponseSchema.parse(value);
}
