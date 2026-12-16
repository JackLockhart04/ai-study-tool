import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export type NoteContentSegment =
  { type: "text"; text: string } | { type: "link"; noteId: string };

const noteLinkTokenPattern =
  /\[\[note:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]\]/gi;

export function parseNoteContent(content: string): NoteContentSegment[] {
  const segments: NoteContentSegment[] = [];
  let textStart = 0;

  for (const match of content.matchAll(noteLinkTokenPattern)) {
    const matchIndex = match.index;
    const noteId = match[1];
    if (matchIndex === undefined || noteId === undefined) continue;

    if (matchIndex > textStart) {
      segments.push({
        type: "text",
        text: content.slice(textStart, matchIndex),
      });
    }
    segments.push({ type: "link", noteId: noteId.toLowerCase() });
    textStart = matchIndex + match[0].length;
  }

  if (textStart < content.length) {
    segments.push({ type: "text", text: content.slice(textStart) });
  }

  return segments;
}

export function extractNoteLinkIds(content: string): string[] {
  return [
    ...new Set(
      parseNoteContent(content)
        .filter((segment) => segment.type === "link")
        .map((segment) => segment.noteId),
    ),
  ];
}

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

const noteBaseSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  collectionIds: z.array(z.uuid()),
});

export const manualNoteSchema = noteBaseSchema.extend({
  type: z.literal("manual"),
  content: z.string(),
});

export const attachmentNoteSchema = noteBaseSchema.extend({
  type: z.literal("attachment"),
  filename: z.string().trim().min(1).max(255),
  mediaType: z.enum(attachmentMediaTypes),
  sizeBytes: z.number().int().nonnegative(),
});

export type ManualNote = z.infer<typeof manualNoteSchema>;
export type AttachmentNote = z.infer<typeof attachmentNoteSchema>;

export const uploadAttachmentResponseSchema = attachmentNoteSchema;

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

export const noteSchema = z.discriminatedUnion("type", [
  manualNoteSchema,
  attachmentNoteSchema,
]);

export type Note = z.infer<typeof noteSchema>;

export const createNoteRequestSchema = manualNoteSchema
  .pick({ title: true, content: true })
  .extend({ collectionIds: z.array(z.uuid()).max(100).optional() });

export type CreateNoteRequest = z.infer<typeof createNoteRequestSchema>;

export const createNoteResponseSchema = noteSchema;

export type CreateNoteResponse = z.infer<typeof createNoteResponseSchema>;

export const listNotesResponseSchema = z.object({
  notes: z.array(noteSchema),
});

export type ListNotesResponse = z.infer<typeof listNotesResponseSchema>;

export const getNoteResponseSchema = noteSchema;
export type GetNoteResponse = z.infer<typeof getNoteResponseSchema>;

export const updateNoteRequestSchema = manualNoteSchema
  .pick({ title: true, content: true })
  .partial()
  .refine((input) => input.title !== undefined || input.content !== undefined, {
    message: "At least one field is required",
  });

export type UpdateNoteRequest = z.infer<typeof updateNoteRequestSchema>;

export const updateNoteResponseSchema = manualNoteSchema;
export type UpdateNoteResponse = z.infer<typeof updateNoteResponseSchema>;
