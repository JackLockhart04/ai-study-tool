import { STATUS_CODES } from "node:http";
import { healthResponseSchema } from "@ai-study-tool/shared";
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";
import {
  type CurrentUserContextOptions,
  registerCurrentUserContext,
} from "./current-user.js";
import { registerNoteRoutes } from "./notes/routes.js";
import type { NoteService } from "./notes/service.js";

export interface AppDependencies {
  currentUserContext: CurrentUserContextOptions;
  noteService?: NoteService;
}

export function buildApp(
  dependencies: AppDependencies,
  options: FastifyServerOptions = {},
): FastifyInstance {
  const app = Fastify({ logger: true, ...options });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const candidateStatusCode = error.statusCode;
    const statusCode =
      candidateStatusCode &&
      candidateStatusCode >= 400 &&
      candidateStatusCode <= 599
        ? candidateStatusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error({ err: error }, "Request failed");
    }

    return reply.status(statusCode).send({
      statusCode,
      error: STATUS_CODES[statusCode] ?? "Error",
      message: statusCode >= 500 ? "Internal Server Error" : error.message,
    });
  });

  app.get("/health", () => healthResponseSchema.parse({ status: "ok" }));

  registerCurrentUserContext(app, dependencies.currentUserContext);

  if (dependencies.noteService) {
    registerNoteRoutes(app, dependencies.noteService);
  }

  return app;
}
