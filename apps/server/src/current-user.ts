import { z } from "zod";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { ServerConfig } from "./config.js";

export const developmentUserHeader = "x-development-user-id";

export interface CurrentUser {
  id: string;
  displayName: string;
}

export interface CurrentUserContextOptions {
  nodeEnv: ServerConfig["NODE_ENV"];
  findUserById: (id: string) => Promise<CurrentUser | undefined>;
}

declare module "fastify" {
  interface FastifyRequest {
    currentUser: CurrentUser | null;
  }
}

function requestError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
}

export function registerCurrentUserContext(
  app: FastifyInstance,
  options: CurrentUserContextOptions,
): void {
  app.decorateRequest("currentUser", null);

  app.addHook("preHandler", async (request) => {
    if (request.routeOptions.url === "/health") {
      return;
    }

    if (options.nodeEnv === "production") {
      throw requestError(
        401,
        "Development user identity is disabled in production",
      );
    }

    const userId = request.headers[developmentUserHeader];

    if (userId === undefined) {
      throw requestError(401, `Missing ${developmentUserHeader} header`);
    }

    if (typeof userId !== "string" || !z.uuid().safeParse(userId).success) {
      throw requestError(400, `Invalid ${developmentUserHeader} header`);
    }

    const user = await options.findUserById(userId);

    if (!user) {
      throw requestError(401, "Unknown development user");
    }

    request.currentUser = user;
  });
}

export function requireCurrentUser(request: FastifyRequest): CurrentUser {
  if (!request.currentUser) {
    throw requestError(401, "Current user is unavailable");
  }

  return request.currentUser;
}
