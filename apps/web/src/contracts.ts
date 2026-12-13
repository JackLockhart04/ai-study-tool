import {
  type CreateNoteResponse,
  createNoteResponseSchema,
  type HealthResponse,
  healthResponseSchema,
  type ListNotesResponse,
  listNotesResponseSchema,
} from "@ai-study-tool/shared";

export function parseHealthResponse(value: unknown): HealthResponse {
  return healthResponseSchema.parse(value);
}

export function parseCreateNoteResponse(value: unknown): CreateNoteResponse {
  return createNoteResponseSchema.parse(value);
}

export function parseListNotesResponse(value: unknown): ListNotesResponse {
  return listNotesResponseSchema.parse(value);
}
