import {
  type AttachmentUploadPolicy,
  attachmentUploadPolicySchema,
  type CreateNoteResponse,
  createNoteResponseSchema,
  type HealthResponse,
  healthResponseSchema,
  type ListNotesResponse,
  listNotesResponseSchema,
  type UploadAttachmentResponse,
  uploadAttachmentResponseSchema,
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

export function parseAttachmentUploadPolicy(
  value: unknown,
): AttachmentUploadPolicy {
  return attachmentUploadPolicySchema.parse(value);
}

export function parseUploadAttachmentResponse(
  value: unknown,
): UploadAttachmentResponse {
  return uploadAttachmentResponseSchema.parse(value);
}
