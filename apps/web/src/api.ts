import type {
  CreateNoteRequest,
  CreateNoteResponse,
  HealthResponse,
  ListNotesResponse,
} from "@ai-study-tool/shared";
import {
  parseCreateNoteResponse,
  parseHealthResponse,
  parseListNotesResponse,
} from "./contracts";

const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const developmentUserId =
  import.meta.env.VITE_DEVELOPMENT_USER_ID ||
  "00000000-0000-4000-8000-000000000001";

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      "x-development-user-id": developmentUserId,
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json();
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiUrl}/health`);

  if (!response.ok) {
    throw new Error(`Health request failed with status ${response.status}`);
  }

  return parseHealthResponse(await response.json());
}

export async function listNotes(): Promise<ListNotesResponse> {
  return parseListNotesResponse(await request("/notes"));
}

export async function createNote(
  input: CreateNoteRequest,
): Promise<CreateNoteResponse> {
  return parseCreateNoteResponse(
    await request("/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}
