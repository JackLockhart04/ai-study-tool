import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createNoteResponseSchema,
  listNotesResponseSchema,
} from "@ai-study-tool/shared";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createLocalAttachmentStorage } from "../src/attachments/storage.js";
import { createDatabase } from "../src/db/client.js";
import { notes, users } from "../src/db/schema.js";
import { createNoteService } from "../src/notes/service.js";

const databaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl =
  databaseUrl ??
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";

const firstUser = {
  id: "00000000-0000-4000-8000-000000000001",
  displayName: "Development User One",
};

const secondUser = {
  id: "00000000-0000-4000-8000-000000000002",
  displayName: "Development User Two",
};

describe.skipIf(!databaseUrl)("notes API integration", () => {
  const database = createDatabase(testDatabaseUrl);
  const createdNoteIds: string[] = [];
  const attachmentStorage = createLocalAttachmentStorage(
    join(tmpdir(), `ai-study-notes-${randomUUID()}`),
    1024,
  );
  const app = buildApp(
    {
      currentUserContext: {
        nodeEnv: "test",
        findUserById: async (id) => {
          const [user] = await database.db
            .select({ id: users.id, displayName: users.displayName })
            .from(users)
            .where(eq(users.id, id))
            .limit(1);

          return user;
        },
      },
      noteService: createNoteService(database.db, attachmentStorage),
    },
    { logger: false },
  );

  beforeAll(async () => {
    await database.db
      .insert(users)
      .values([firstUser, secondUser])
      .onConflictDoNothing();
  });

  afterEach(async () => {
    if (createdNoteIds.length > 0) {
      await database.db.delete(notes).where(inArray(notes.id, createdNoteIds));
      createdNoteIds.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  async function createNoteFor(userId: string, title: string) {
    const response = await app.inject({
      method: "POST",
      url: "/notes",
      headers: { "x-development-user-id": userId },
      payload: { title, content: `${title} content` },
    });

    expect(response.statusCode).toBe(201);
    const note = createNoteResponseSchema.parse(response.json());
    createdNoteIds.push(note.id);
    return note;
  }

  async function listNotesFor(userId: string) {
    const response = await app.inject({
      method: "GET",
      url: "/notes",
      headers: { "x-development-user-id": userId },
    });

    expect(response.statusCode).toBe(200);
    return listNotesResponseSchema.parse(response.json()).notes;
  }

  it.each([firstUser, secondUser])(
    "creates and lists notes for $displayName",
    async (user) => {
      const created = await createNoteFor(user.id, `${user.displayName} note`);
      const listed = await listNotesFor(user.id);

      expect(listed).toContainEqual(created);
    },
  );

  it("does not return another user's notes", async () => {
    const firstUsersNote = await createNoteFor(firstUser.id, "Private note");
    const secondUsersNotes = await listNotesFor(secondUser.id);

    expect(secondUsersNotes.map((note) => note.id)).not.toContain(
      firstUsersNote.id,
    );
  });
});
