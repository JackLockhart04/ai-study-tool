import {
  createNoteRequestSchema,
  createNoteResponseSchema,
  getNoteResponseSchema,
  listNotesResponseSchema,
  updateNoteRequestSchema,
  updateNoteResponseSchema,
  uploadAttachmentResponseSchema,
} from "@ai-study-tool/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AttachmentStorageError } from "../attachments/storage.js";
import { requireCurrentUser } from "../current-user.js";
import type { NoteService } from "./service.js";

function invalidRequest() {
  return Object.assign(new Error("Invalid request body"), { statusCode: 400 });
}

const noteParamsSchema = z.object({ noteId: z.uuid() });

function attachmentError(error: AttachmentStorageError) {
  const statusCode =
    error.code === "file_too_large"
      ? 413
      : error.code === "unsupported_file"
        ? 415
        : 400;
  return Object.assign(error, { statusCode });
}

function encodedFilename(filename: string): string {
  return encodeURIComponent(filename).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function registerNoteRoutes(
  app: FastifyInstance,
  noteService: NoteService,
): void {
  app.post("/notes", async (request, reply) => {
    const input = createNoteRequestSchema.safeParse(request.body);
    if (!input.success) throw invalidRequest();
    const note = await noteService.create(
      requireCurrentUser(request),
      input.data,
    );
    return reply.status(201).send(createNoteResponseSchema.parse(note));
  });

  app.post("/notes/attachments", async (request, reply) => {
    if (!request.isMultipart()) throw invalidRequest();
    const file = await request.file();
    if (file?.fieldname !== "file") throw invalidRequest();

    try {
      const note = await noteService.createAttachment(
        requireCurrentUser(request),
        {
          stream: file.file,
          filename: file.filename,
          declaredMediaType: file.mimetype,
        },
      );
      return reply.status(201).send(uploadAttachmentResponseSchema.parse(note));
    } catch (error) {
      file.file.resume();
      if (error instanceof AttachmentStorageError) {
        throw attachmentError(error);
      }
      throw error;
    }
  });

  app.get("/notes", async (request) => {
    const listed = await noteService.list(requireCurrentUser(request));
    return listNotesResponseSchema.parse({ notes: listed });
  });

  app.get<{ Params: { noteId: string } }>("/notes/:noteId", async (request) => {
    const params = noteParamsSchema.safeParse(request.params);
    if (!params.success) throw invalidRequest();
    const note = await noteService.get(
      requireCurrentUser(request),
      params.data.noteId,
    );
    return getNoteResponseSchema.parse(note);
  });

  app.patch<{ Params: { noteId: string } }>(
    "/notes/:noteId",
    async (request) => {
      const params = noteParamsSchema.safeParse(request.params);
      const input = updateNoteRequestSchema.safeParse(request.body);
      if (!params.success || !input.success) throw invalidRequest();
      const note = await noteService.update(
        requireCurrentUser(request),
        params.data.noteId,
        input.data,
      );
      return updateNoteResponseSchema.parse(note);
    },
  );

  app.delete<{ Params: { noteId: string } }>(
    "/notes/:noteId",
    async (request, reply) => {
      const params = noteParamsSchema.safeParse(request.params);
      if (!params.success) throw invalidRequest();
      await noteService.delete(requireCurrentUser(request), params.data.noteId);
      return reply.status(204).send();
    },
  );

  app.get<{ Params: { noteId: string } }>(
    "/notes/:noteId/content",
    async (request, reply) => {
      const params = noteParamsSchema.safeParse(request.params);
      if (!params.success) throw invalidRequest();
      const download = await noteService.downloadAttachment(
        requireCurrentUser(request),
        params.data.noteId,
      );
      return reply
        .header("content-type", download.attachment.mediaType)
        .header("content-length", download.attachment.sizeBytes)
        .header(
          "content-disposition",
          `attachment; filename*=UTF-8''${encodedFilename(download.attachment.filename)}`,
        )
        .header("x-content-type-options", "nosniff")
        .send(download.content);
    },
  );
}
