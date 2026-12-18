import { z } from "zod";
import { getAuth } from "@clerk/fastify";
import type { FastifyInstance, FastifyRequest } from "fastify";

export const developmentUserHeader = "x-development-user-id";

export interface CurrentUser {
  id: string;
  displayName: string;
}

export interface CurrentUserContextOptions {
  mode: "development" | "clerk";
  findUserById?: (id: string) => Promise<CurrentUser | undefined>;
  resolveHostedUser?: (subject: string) => Promise<CurrentUser>;
  getHostedAuthentication?: (request: FastifyRequest) => {
    subject: string | null;
    authorizedParty?: string;
  };
  authorizedParties?: readonly string[];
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

    if (options.mode === "clerk") {
      const auth = options.getHostedAuthentication
        ? options.getHostedAuthentication(request)
        : (() => {
            const clerkAuth = getAuth(request);
            const authorizedParty = clerkAuth.sessionClaims?.azp;
            return {
              subject: clerkAuth.userId,
              ...(authorizedParty ? { authorizedParty } : {}),
            };
          })();
      const subject = auth.subject;
      if (!subject) throw requestError(401, "Authentication is required");
      if (
        options.authorizedParties &&
        (!auth.authorizedParty ||
          !options.authorizedParties.includes(auth.authorizedParty))
      ) {
        throw requestError(401, "Authentication origin is not authorized");
      }
      if (!options.resolveHostedUser) {
        throw new Error("Hosted user resolution is unavailable");
      }
      request.currentUser = await options.resolveHostedUser(subject);
      return;
    }

    const userId = request.headers[developmentUserHeader];

    if (userId === undefined) {
      throw requestError(401, `Missing ${developmentUserHeader} header`);
    }

    if (typeof userId !== "string" || !z.uuid().safeParse(userId).success) {
      throw requestError(400, `Invalid ${developmentUserHeader} header`);
    }

    const user = await options.findUserById?.(userId);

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
