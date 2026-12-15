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

export const allNotesCollectionSchema = z.object({
  kind: z.literal("all"),
  name: z.literal("All notes"),
});

export const persistedCollectionSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["general", "named"]),
  name: z.string().trim().min(1).max(100),
});

export const collectionSchema = z.discriminatedUnion("kind", [
  allNotesCollectionSchema,
  persistedCollectionSchema,
]);

export type Collection = z.infer<typeof collectionSchema>;

export const listCollectionsResponseSchema = z.object({
  collections: z.array(collectionSchema),
});

export type ListCollectionsResponse = z.infer<
  typeof listCollectionsResponseSchema
>;

const collectionNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((name) => name.toLowerCase() !== "general", {
    message: "General is reserved",
  });

export const createCollectionRequestSchema = z.object({
  name: collectionNameSchema,
});

export type CreateCollectionRequest = z.infer<
  typeof createCollectionRequestSchema
>;

export const updateCollectionRequestSchema = createCollectionRequestSchema;

export type UpdateCollectionRequest = z.infer<
  typeof updateCollectionRequestSchema
>;

export const collectionResponseSchema = persistedCollectionSchema;

export type CollectionResponse = z.infer<typeof collectionResponseSchema>;

export const replaceNoteCollectionsRequestSchema = z.object({
  collectionIds: z.array(z.uuid()).max(100),
});

export type ReplaceNoteCollectionsRequest = z.infer<
  typeof replaceNoteCollectionsRequestSchema
>;

export const noteCollectionsResponseSchema =
  replaceNoteCollectionsRequestSchema;

export type NoteCollectionsResponse = z.infer<
  typeof noteCollectionsResponseSchema
>;

export const noteSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  content: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  attachments: z.array(attachmentSchema),
  collectionIds: z.array(z.uuid()),
});

export type Note = z.infer<typeof noteSchema>;

export const createNoteRequestSchema = noteSchema
  .pick({
    title: true,
    content: true,
  })
  .extend({ collectionIds: z.array(z.uuid()).max(100).optional() });

export type CreateNoteRequest = z.infer<typeof createNoteRequestSchema>;

export const createNoteResponseSchema = noteSchema;

export type CreateNoteResponse = z.infer<typeof createNoteResponseSchema>;

export const listNotesResponseSchema = z.object({
  notes: z.array(noteSchema),
});

export type ListNotesResponse = z.infer<typeof listNotesResponseSchema>;
