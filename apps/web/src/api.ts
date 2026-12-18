import type {
  AttachmentUploadPolicy,
  CollectionResponse,
  CreateCollectionRequest,
  CreateNoteRequest,
  CreateNoteResponse,
  GetNoteResponse,
  HealthResponse,
  ListCollectionsResponse,
  ListNotesResponse,
  NoteCollectionsResponse,
  ReplaceNoteCollectionsRequest,
  UpdateCollectionRequest,
  UpdateNoteRequest,
  UpdateNoteResponse,
  UploadAttachmentResponse,
} from "@ai-study-tool/shared";
import {
  parseAttachmentUploadPolicy,
  parseCollectionResponse,
  parseCreateNoteResponse,
  parseGetNoteResponse,
  parseHealthResponse,
  parseListCollectionsResponse,
  parseListNotesResponse,
  parseNoteCollectionsResponse,
  parseUpdateNoteResponse,
  parseUploadAttachmentResponse,
} from "./contracts";
import { authenticationMode } from "./environment";

const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const developmentUserId =
  import.meta.env.VITE_DEVELOPMENT_USER_ID ||
  "00000000-0000-4000-8000-000000000001";
type AuthenticationFailureHandler = (status: 401 | 403) => void;
let authenticationFailureHandler: AuthenticationFailureHandler | undefined;

export function setAuthenticationFailureHandler(
  handler: AuthenticationFailureHandler,
): () => void {
  authenticationFailureHandler = handler;
  return () => {
    if (authenticationFailureHandler === handler) {
      authenticationFailureHandler = undefined;
    }
  };
}

function developmentHeaders(): Record<string, string> {
  return authenticationMode === "development"
    ? { "x-development-user-id": developmentUserId }
    : {};
}

function handleAuthenticationFailure(status: number): void {
  if (status === 401 || status === 403) authenticationFailureHandler?.(status);
}

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...developmentHeaders(),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    handleAuthenticationFailure(response.status);
    throw new ApiError(response.status);
  }

  return response.json();
}

async function requestWithoutResponse(
  path: string,
  init?: RequestInit,
): Promise<void> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...developmentHeaders(),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    handleAuthenticationFailure(response.status);
    throw new ApiError(response.status);
  }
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

export async function listCollections(): Promise<ListCollectionsResponse> {
  return parseListCollectionsResponse(await request("/collections"));
}

export async function createCollection(
  input: CreateCollectionRequest,
): Promise<CollectionResponse> {
  return parseCollectionResponse(
    await request("/collections", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function renameCollection(
  collectionId: string,
  input: UpdateCollectionRequest,
): Promise<CollectionResponse> {
  return parseCollectionResponse(
    await request(`/collections/${collectionId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteCollection(collectionId: string): Promise<void> {
  await requestWithoutResponse(`/collections/${collectionId}`, {
    method: "DELETE",
  });
}

export async function listCollectionNotes(
  collectionId: string | "all",
): Promise<ListNotesResponse> {
  return parseListNotesResponse(
    await request(
      collectionId === "all"
        ? "/collections/all/notes"
        : `/collections/${collectionId}/notes`,
    ),
  );
}

export async function getNote(noteId: string): Promise<GetNoteResponse> {
  return parseGetNoteResponse(await request(`/notes/${noteId}`));
}

export async function getAttachmentUploadPolicy(): Promise<AttachmentUploadPolicy> {
  return parseAttachmentUploadPolicy(await request("/attachments/policy"));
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

export async function updateNote(
  noteId: string,
  input: UpdateNoteRequest,
): Promise<UpdateNoteResponse> {
  return parseUpdateNoteResponse(
    await request(`/notes/${noteId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function replaceNoteCollections(
  noteId: string,
  input: ReplaceNoteCollectionsRequest,
): Promise<NoteCollectionsResponse> {
  return parseNoteCollectionsResponse(
    await request(`/notes/${noteId}/collections`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export function uploadAttachment(
  file: File,
  onProgress: (percentage: number) => void,
): Promise<UploadAttachmentResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", file, file.name);

    xhr.open("POST", `${apiUrl}/notes/attachments`);
    xhr.withCredentials = true;
    for (const [name, value] of Object.entries(developmentHeaders())) {
      xhr.setRequestHeader(name, value);
    }
    xhr.responseType = "json";

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(parseUploadAttachmentResponse(xhr.response));
        } catch (error) {
          reject(error);
        }
        return;
      }

      handleAuthenticationFailure(xhr.status);
      reject(new ApiError(xhr.status));
    });
    xhr.addEventListener("error", () => reject(new ApiError(0)));
    xhr.addEventListener("abort", () => reject(new ApiError(0)));
    xhr.send(formData);
  });
}

export async function getAttachmentBlob(noteId: string): Promise<Blob> {
  const response = await fetch(`${apiUrl}/notes/${noteId}/content`, {
    credentials: "same-origin",
    headers: developmentHeaders(),
  });

  if (!response.ok) {
    handleAuthenticationFailure(response.status);
    throw new ApiError(response.status);
  }

  return response.blob();
}
