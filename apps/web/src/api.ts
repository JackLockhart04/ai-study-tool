import type {
  AttachmentUploadPolicy,
  CreateNoteRequest,
  CreateNoteResponse,
  HealthResponse,
  ListNotesResponse,
  UploadAttachmentResponse,
} from "@ai-study-tool/shared";
import {
  parseAttachmentUploadPolicy,
  parseCreateNoteResponse,
  parseHealthResponse,
  parseListNotesResponse,
  parseUploadAttachmentResponse,
} from "./contracts";

const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const developmentUserId =
  import.meta.env.VITE_DEVELOPMENT_USER_ID ||
  "00000000-0000-4000-8000-000000000001";

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      "x-development-user-id": developmentUserId,
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status);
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

export function uploadAttachment(
  noteId: string,
  file: File,
  onProgress: (percentage: number) => void,
): Promise<UploadAttachmentResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", file, file.name);

    xhr.open("POST", `${apiUrl}/notes/${noteId}/attachments`);
    xhr.setRequestHeader("x-development-user-id", developmentUserId);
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

      reject(new ApiError(xhr.status));
    });
    xhr.addEventListener("error", () => reject(new ApiError(0)));
    xhr.addEventListener("abort", () => reject(new ApiError(0)));
    xhr.send(formData);
  });
}

export async function getAttachmentBlob(
  noteId: string,
  attachmentId: string,
): Promise<Blob> {
  const response = await fetch(
    `${apiUrl}/notes/${noteId}/attachments/${attachmentId}`,
    {
      headers: { "x-development-user-id": developmentUserId },
    },
  );

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  return response.blob();
}
