import {
  createNoteRequestSchema,
  createNoteResponseSchema,
  listNotesResponseSchema,
} from "@ai-study-tool/shared";
import type { FastifyInstance } from "fastify";
import { requireCurrentUser } from "../current-user.js";
import type { NoteService } from "./service.js";

function invalidRequest() {
  return Object.assign(new Error("Invalid request body"), { statusCode: 400 });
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
}
