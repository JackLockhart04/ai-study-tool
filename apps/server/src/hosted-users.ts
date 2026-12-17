import { and, eq } from "drizzle-orm";
import type { createDatabase } from "./db/client.js";
import { collections, users } from "./db/schema.js";
import type { CurrentUser } from "./current-user.js";

type Database = ReturnType<typeof createDatabase>["db"];

export interface HostedUserProfile {
  subject: string;
  displayName: string;
  primaryEmail: string | null;
  primaryEmailVerified: boolean;
}

export interface HostedUserService {
  resolve(subject: string): Promise<CurrentUser>;
}

function httpError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createHostedUserService(
  database: Database,
  options: {
    provider: string;
    allowedEmails: readonly string[];
    getProfile: (subject: string) => Promise<HostedUserProfile>;
  },
): HostedUserService {
  const allowedEmails = new Set(options.allowedEmails.map(normalizeEmail));

  async function findUser(subject: string) {
    const [user] = await database
      .select({
        id: users.id,
        displayName: users.displayName,
        isActive: users.isActive,
      })
      .from(users)
      .where(
        and(
          eq(users.authProvider, options.provider),
          eq(users.authSubject, subject),
        ),
      )
      .limit(1);

    return user;
  }

  function requireActive(
    user: Awaited<ReturnType<typeof findUser>>,
  ): CurrentUser | undefined {
    if (!user) return undefined;
    if (!user.isActive) throw httpError(403, "Account access is disabled");
    return { id: user.id, displayName: user.displayName };
  }

  return {
    async resolve(subject) {
      const existing = requireActive(await findUser(subject));
      if (existing) return existing;

      const profile = await options.getProfile(subject);
      const email = profile.primaryEmail
        ? normalizeEmail(profile.primaryEmail)
        : null;
      if (
        profile.subject !== subject ||
        !profile.primaryEmailVerified ||
        !email ||
        !allowedEmails.has(email)
      ) {
        throw httpError(403, "Account is not approved for this preview");
      }

      try {
        const created = await database.transaction(async (transaction) => {
          const [user] = await transaction
            .insert(users)
            .values({
              displayName: profile.displayName,
              authProvider: options.provider,
              authSubject: subject,
            })
            .returning({ id: users.id, displayName: users.displayName });
          if (!user) throw new Error("Failed to create hosted user");

          await transaction.insert(collections).values({
            userId: user.id,
            name: "General",
            isGeneral: true,
          });
          return user;
        });
        return created;
      } catch (error) {
        const concurrent = requireActive(await findUser(subject));
        if (concurrent) return concurrent;
        throw error;
      }
    },
  };
}
