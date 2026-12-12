import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const noteSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  content: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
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
