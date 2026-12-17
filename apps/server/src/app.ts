import { STATUS_CODES } from "node:http";
import {
  attachmentMediaTypes,
  attachmentUploadPolicySchema,
  healthResponseSchema,
} from "@ai-study-tool/shared";
import multipart from "@fastify/multipart";
import { clerkPlugin, type ClerkFastifyOptions } from "@clerk/fastify";
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";
import { defaultAttachmentMaximumSizeBytes } from "./config.js";
import { registerCollectionRoutes } from "./collections/routes.js";
import type { CollectionService } from "./collections/service.js";
import {
  type CurrentUserContextOptions,
  registerCurrentUserContext,
} from "./current-user.js";
import { registerNoteRoutes } from "./notes/routes.js";
import type { NoteService } from "./notes/service.js";

export interface AppDependencies {
  currentUserContext: CurrentUserContextOptions;
  clerk?: ClerkFastifyOptions;
  noteService?: NoteService;
  collectionService?: CollectionService;
  attachmentMaximumSizeBytes?: number;
}

export function buildApp(
  dependencies: AppDependencies,
  options: FastifyServerOptions = {},
): FastifyInstance {
  const app = Fastify({ logger: true, ...options });
  const attachmentMaximumSizeBytes =
    dependencies.attachmentMaximumSizeBytes ??
    defaultAttachmentMaximumSizeBytes;

  app.register(multipart, {
    limits: {
      // The storage layer must observe one over-limit byte so it can reject
      // instead of accepting content truncated by the multipart parser.
      fileSize: attachmentMaximumSizeBytes + 1,
      files: 1,
      parts: 1,
    },
  });

  if (dependencies.currentUserContext.mode === "clerk") {
    if (dependencies.clerk) app.register(clerkPlugin, dependencies.clerk);
    else if (!dependencies.currentUserContext.getHostedAuthentication) {
      throw new Error("Clerk configuration is required in Clerk mode");
    }
  }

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

  app.get("/attachments/policy", () =>
    attachmentUploadPolicySchema.parse({
      maxSizeBytes: attachmentMaximumSizeBytes,
      mediaTypes: attachmentMediaTypes,
    }),
  );

  if (dependencies.noteService) {
    registerNoteRoutes(app, dependencies.noteService);
  }

  if (dependencies.noteService && dependencies.collectionService) {
    registerCollectionRoutes(
      app,
      dependencies.collectionService,
      dependencies.noteService,
    );
  }

  return app;
}
