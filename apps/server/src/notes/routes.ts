import {
  createNoteRequestSchema,
  createNoteResponseSchema,
  listNotesResponseSchema,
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
const attachmentParamsSchema = noteParamsSchema.extend({
  attachmentId: z.uuid(),
});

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

    if (!input.success) {
      throw invalidRequest();
    }

    const note = await noteService.create(
      requireCurrentUser(request),
      input.data,
    );

    return reply.status(201).send(createNoteResponseSchema.parse(note));
  });

  app.get("/notes", async (request) => {
    const notes = await noteService.list(requireCurrentUser(request));

    return listNotesResponseSchema.parse({ notes });
  });

  app.post<{ Params: { noteId: string } }>(
    "/notes/:noteId/attachments",
    async (request, reply) => {
      const params = noteParamsSchema.safeParse(request.params);

      if (!params.success || !request.isMultipart()) {
        throw invalidRequest();
      }

      const file = await request.file();

      if (file?.fieldname !== "file") {
        throw invalidRequest();
      }

      try {
        const attachment = await noteService.uploadAttachment(
          requireCurrentUser(request),
          params.data.noteId,
          {
            stream: file.file,
            filename: file.filename,
            declaredMediaType: file.mimetype,
          },
        );

        return reply
          .status(201)
          .send(uploadAttachmentResponseSchema.parse(attachment));
      } catch (error) {
        file.file.resume();

        if (error instanceof AttachmentStorageError) {
          throw attachmentError(error);
        }

        throw error;
      }
    },
  );

  app.get<{
    Params: { noteId: string; attachmentId: string };
  }>("/notes/:noteId/attachments/:attachmentId", async (request, reply) => {
    const params = attachmentParamsSchema.safeParse(request.params);

    if (!params.success) {
      throw invalidRequest();
    }

    const download = await noteService.downloadAttachment(
      requireCurrentUser(request),
      params.data.noteId,
      params.data.attachmentId,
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
  });
}
