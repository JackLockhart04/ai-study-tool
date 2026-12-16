import {
  type AttachmentUploadPolicy,
  attachmentUploadPolicySchema,
  type CollectionResponse,
  collectionResponseSchema,
  type CreateNoteResponse,
  createNoteResponseSchema,
  type GetNoteResponse,
  getNoteResponseSchema,
  type HealthResponse,
  healthResponseSchema,
  type ListCollectionsResponse,
  listCollectionsResponseSchema,
  type ListNotesResponse,
  listNotesResponseSchema,
  type NoteCollectionsResponse,
  noteCollectionsResponseSchema,
  type UploadAttachmentResponse,
  uploadAttachmentResponseSchema,
  type UpdateNoteResponse,
  updateNoteResponseSchema,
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

export function parseListCollectionsResponse(
  value: unknown,
): ListCollectionsResponse {
  return listCollectionsResponseSchema.parse(value);
}

export function parseCollectionResponse(value: unknown): CollectionResponse {
  return collectionResponseSchema.parse(value);
}

export function parseGetNoteResponse(value: unknown): GetNoteResponse {
  return getNoteResponseSchema.parse(value);
}

export function parseUpdateNoteResponse(value: unknown): UpdateNoteResponse {
  return updateNoteResponseSchema.parse(value);
}

export function parseNoteCollectionsResponse(
  value: unknown,
): NoteCollectionsResponse {
  return noteCollectionsResponseSchema.parse(value);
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
