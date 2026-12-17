import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createLocalAttachmentStorage } from "../src/attachments/storage.js";
import { createDatabase } from "../src/db/client.js";
import { collections, users } from "../src/db/schema.js";
import {
  createHostedUserService,
  type HostedUserProfile,
} from "../src/hosted-users.js";
import { createNoteService } from "../src/notes/service.js";

const databaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl =
  databaseUrl ??
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";

describe.skipIf(!databaseUrl)("hosted user provisioning", () => {
  const database = createDatabase(testDatabaseUrl);
  const createdUserIds: string[] = [];

  function createService(
    profiles: HostedUserProfile[],
    allowedEmails: string[],
  ) {
    const profilesBySubject = new Map(
      profiles.map((profile) => [profile.subject, profile]),
    );
    return createHostedUserService(database.db, {
      provider: "clerk",
      allowedEmails,
      getProfile: async (subject) => {
        const profile = profilesBySubject.get(subject);
        if (!profile) throw new Error("Missing hosted profile fixture");
        return profile;
      },
    });
  }

  function profile(email: string): HostedUserProfile {
    return {
      subject: `clerk-${randomUUID()}`,
      displayName: email.split("@")[0] ?? "Preview user",
      primaryEmail: email,
      primaryEmailVerified: true,
    };
  }

  afterEach(async () => {
    if (createdUserIds.length > 0) {
      await database.db
        .delete(users)
        .where(inArray(users.id, createdUserIds.splice(0)));
    }
  });

  afterAll(async () => {
    await database.close();
  });

  it("provisions one internal user and General collection idempotently", async () => {
    const hostedProfile = profile("Owner@Example.com");
    const service = createService([hostedProfile], ["owner@example.com"]);

    const [first, repeated] = await Promise.all([
      service.resolve(hostedProfile.subject),
      service.resolve(hostedProfile.subject),
    ]);
    createdUserIds.push(first.id);

    expect(repeated).toEqual(first);
    const [result] = await database.db
      .select({ count: count() })
      .from(collections)
      .where(
        and(eq(collections.userId, first.id), eq(collections.isGeneral, true)),
      );
    expect(result?.count).toBe(1);
  });

  it.each([
    ["an email outside the allowlist", "friend@example.com", true],
    ["an unverified email", "owner@example.com", false],
  ])("rejects %s without creating a user", async (_case, email, verified) => {
    const hostedProfile = { ...profile(email), primaryEmailVerified: verified };
    const service = createService([hostedProfile], ["owner@example.com"]);

    await expect(service.resolve(hostedProfile.subject)).rejects.toMatchObject({
      statusCode: 403,
    });
    const [created] = await database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.authSubject, hostedProfile.subject));
    expect(created).toBeUndefined();
  });

  it("rejects a disabled user without deleting their data", async () => {
    const hostedProfile = profile("owner@example.com");
    const service = createService([hostedProfile], ["owner@example.com"]);
    const created = await service.resolve(hostedProfile.subject);
    createdUserIds.push(created.id);
    await database.db
      .update(users)
      .set({ isActive: false })
      .where(eq(users.id, created.id));

    await expect(service.resolve(hostedProfile.subject)).rejects.toMatchObject({
      statusCode: 403,
    });
    const [persisted] = await database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, created.id));
    expect(persisted).toEqual({ id: created.id });
  });

  it("keeps two hosted users isolated through the existing service scope", async () => {
    const firstProfile = profile("owner@example.com");
    const secondProfile = profile("friend@example.com");
    const service = createService(
      [firstProfile, secondProfile],
      ["owner@example.com", "friend@example.com"],
    );
    const [first, second] = await Promise.all([
      service.resolve(firstProfile.subject),
      service.resolve(secondProfile.subject),
    ]);
    createdUserIds.push(first.id, second.id);
    const noteService = createNoteService(
      database.db,
      createLocalAttachmentStorage(
        join(tmpdir(), `hosted-user-test-${randomUUID()}`),
        1024,
      ),
    );
    const note = await noteService.create(first, {
      title: "Private note",
      content: "Only the owner can read this.",
    });

    await expect(noteService.get(second, note.id)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
