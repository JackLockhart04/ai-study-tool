import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const attachmentMediaTypes = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const attachmentUploadPolicySchema = z.object({
  maxSizeBytes: z.number().int().positive(),
  mediaTypes: z.array(z.enum(attachmentMediaTypes)),
});

export type AttachmentUploadPolicy = z.infer<
  typeof attachmentUploadPolicySchema
>;

export const attachmentSchema = z.object({
  id: z.uuid(),
  noteId: z.uuid(),
  filename: z.string().trim().min(1).max(255),
  mediaType: z.enum(attachmentMediaTypes),
  sizeBytes: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
});

export type Attachment = z.infer<typeof attachmentSchema>;

export const uploadAttachmentResponseSchema = attachmentSchema;

export type UploadAttachmentResponse = z.infer<
  typeof uploadAttachmentResponseSchema
>;

export const noteSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  content: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  attachments: z.array(attachmentSchema),
});

export type Note = z.infer<typeof noteSchema>;

export const createNoteRequestSchema = noteSchema.pick({
  title: true,
  content: true,
});

export type CreateNoteRequest = z.infer<typeof createNoteRequestSchema>;

export const createNoteResponseSchema = noteSchema;

export type CreateNoteResponse = z.infer<typeof createNoteResponseSchema>;

export const listNotesResponseSchema = z.object({
  notes: z.array(noteSchema),
});

export type ListNotesResponse = z.infer<typeof listNotesResponseSchema>;
