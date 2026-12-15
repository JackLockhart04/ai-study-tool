import {
  collectionResponseSchema,
  createCollectionRequestSchema,
  listCollectionsResponseSchema,
  listNotesResponseSchema,
  noteCollectionsResponseSchema,
  replaceNoteCollectionsRequestSchema,
  updateCollectionRequestSchema,
} from "@ai-study-tool/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireCurrentUser } from "../current-user.js";
import type { NoteService } from "../notes/service.js";
import type { CollectionService } from "./service.js";

const collectionParamsSchema = z.object({ collectionId: z.uuid() });
const noteParamsSchema = z.object({ noteId: z.uuid() });

function invalidRequest() {
  return Object.assign(new Error("Invalid request"), { statusCode: 400 });
}

export function registerCollectionRoutes(
  app: FastifyInstance,
  collectionService: CollectionService,
  noteService: NoteService,
): void {
  app.get("/collections", async (request) => {
    const collections = await collectionService.list(
      requireCurrentUser(request),
    );
    return listCollectionsResponseSchema.parse({ collections });
  });

  app.post("/collections", async (request, reply) => {
    const input = createCollectionRequestSchema.safeParse(request.body);
    if (!input.success) throw invalidRequest();
    const collection = await collectionService.create(
      requireCurrentUser(request),
      input.data,
    );
    return reply.status(201).send(collectionResponseSchema.parse(collection));
  });

  app.patch<{ Params: { collectionId: string } }>(
    "/collections/:collectionId",
    async (request) => {
      const params = collectionParamsSchema.safeParse(request.params);
      const input = updateCollectionRequestSchema.safeParse(request.body);
      if (!params.success || !input.success) throw invalidRequest();
      return collectionResponseSchema.parse(
        await collectionService.rename(
          requireCurrentUser(request),
          params.data.collectionId,
          input.data,
        ),
      );
    },
  );

  app.delete<{ Params: { collectionId: string } }>(
    "/collections/:collectionId",
    async (request, reply) => {
      const params = collectionParamsSchema.safeParse(request.params);
      if (!params.success) throw invalidRequest();
      await collectionService.delete(
        requireCurrentUser(request),
        params.data.collectionId,
      );
      return reply.status(204).send();
    },
  );

  app.get("/collections/all/notes", async (request) => {
    const notes = await noteService.list(requireCurrentUser(request));
    return listNotesResponseSchema.parse({ notes });
  });

  app.get<{ Params: { collectionId: string } }>(
    "/collections/:collectionId/notes",
    async (request) => {
      const params = collectionParamsSchema.safeParse(request.params);
      if (!params.success) throw invalidRequest();
      const notes = await noteService.listForCollection(
        requireCurrentUser(request),
        params.data.collectionId,
      );
      return listNotesResponseSchema.parse({ notes });
    },
  );

  app.put<{ Params: { noteId: string } }>(
    "/notes/:noteId/collections",
    async (request) => {
      const params = noteParamsSchema.safeParse(request.params);
      const input = replaceNoteCollectionsRequestSchema.safeParse(request.body);
      if (!params.success || !input.success) throw invalidRequest();
      return noteCollectionsResponseSchema.parse(
        await collectionService.replaceNoteMemberships(
          requireCurrentUser(request),
          params.data.noteId,
          input.data,
        ),
      );
    },
  );
}
