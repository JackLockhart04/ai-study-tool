import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  createNoteResponseSchema,
  listNotesResponseSchema,
} from "@ai-study-tool/shared";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createLocalAttachmentStorage } from "../src/attachments/storage.js";
import { createDatabase } from "../src/db/client.js";
import { collections, notes, users } from "../src/db/schema.js";
import { createNoteService } from "../src/notes/service.js";

const databaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl =
  databaseUrl ??
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";

const firstUser = {
  id: "10000000-0000-4000-8000-000000000001",
  displayName: "Development User One",
};

const secondUser = {
  id: "10000000-0000-4000-8000-000000000002",
  displayName: "Development User Two",
};

describe.skipIf(!databaseUrl)("notes API integration", () => {
  const database = createDatabase(testDatabaseUrl);
  const createdNoteIds: string[] = [];
  const createdCollectionIds: string[] = [];
  const attachmentStorage = createLocalAttachmentStorage(
    join(tmpdir(), `ai-study-notes-${randomUUID()}`),
    1024,
  );
  const noteService = createNoteService(database.db, attachmentStorage);
  const app = buildApp(
    {
      currentUserContext: {
        mode: "development",
        findUserById: async (id) => {
          const [user] = await database.db
            .select({ id: users.id, displayName: users.displayName })
            .from(users)
            .where(eq(users.id, id))
            .limit(1);

          return user;
        },
      },
      noteService,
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
    if (createdCollectionIds.length > 0) {
      await database.db
        .delete(collections)
        .where(inArray(collections.id, createdCollectionIds));
      createdCollectionIds.length = 0;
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

  it("creates and lists notes through the service", async () => {
    const created = await noteService.create(firstUser, {
      title: "Service note",
      content: "Created without the REST transport",
    });
    createdNoteIds.push(created.id);

    await expect(noteService.list(firstUser)).resolves.toContainEqual(created);
  });

  it("returns an empty list when the user has no notes", async () => {
    await expect(listNotesFor(firstUser.id)).resolves.toEqual([]);
    await expect(noteService.list(firstUser)).resolves.toEqual([]);
  });

  it.each([
    ["a missing title", { content: "Content" }],
    ["a blank title", { title: " ", content: "Content" }],
    ["an overlong title", { title: "a".repeat(201), content: "Content" }],
    ["missing content", { title: "Title" }],
  ])("rejects %s without creating a note", async (_case, payload) => {
    const response = await app.inject({
      method: "POST",
      url: "/notes",
      headers: { "x-development-user-id": firstUser.id },
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      statusCode: 400,
      message: "Invalid request body",
    });
    await expect(noteService.list(firstUser)).resolves.toEqual([]);
  });

  it("returns a generic server error when PostgreSQL rejects note creation", async () => {
    const unpersistedUser = {
      id: "00000000-0000-4000-8000-000000000099",
      displayName: "Unpersisted User",
    };
    const failingApp = buildApp(
      {
        currentUserContext: {
          mode: "development",
          findUserById: async (id) =>
            id === unpersistedUser.id ? unpersistedUser : undefined,
        },
        noteService,
      },
      { logger: false },
    );

    try {
      const response = await failingApp.inject({
        method: "POST",
        url: "/notes",
        headers: { "x-development-user-id": unpersistedUser.id },
        payload: { title: "Rejected note", content: "Content" },
      });

      expect(response.statusCode).toBe(500);
      expect(response.json()).toEqual({
        statusCode: 500,
        error: "Internal Server Error",
        message: "Internal Server Error",
      });
    } finally {
      await failingApp.close();
    }
  });

  it("does not return another user's notes", async () => {
    const firstUsersNote = await createNoteFor(firstUser.id, "Private note");
    const secondUsersNotes = await listNotesFor(secondUser.id);

    expect(secondUsersNotes.map((note) => note.id)).not.toContain(
      firstUsersNote.id,
    );
  });

  it("retrieves, updates, and deletes an owned manual note", async () => {
    const created = await createNoteFor(firstUser.id, "Original title");

    const retrieved = await app.inject({
      method: "GET",
      url: `/notes/${created.id}`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(retrieved.statusCode).toBe(200);
    expect(retrieved.json()).toEqual(created);

    const updated = await app.inject({
      method: "PATCH",
      url: `/notes/${created.id}`,
      headers: { "x-development-user-id": firstUser.id },
      payload: { title: "Updated title", content: "Updated content" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      id: created.id,
      type: "manual",
      title: "Updated title",
      content: "Updated content",
    });

    const deleted = await app.inject({
      method: "DELETE",
      url: `/notes/${created.id}`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(deleted.statusCode).toBe(204);
    await expect(listNotesFor(firstUser.id)).resolves.toEqual([]);
  });

  it("prevents another user from retrieving, updating, or deleting a note", async () => {
    const created = await createNoteFor(firstUser.id, "Private note");
    const headers = { "x-development-user-id": secondUser.id };

    const retrieved = await app.inject({
      method: "GET",
      url: `/notes/${created.id}`,
      headers,
    });
    expect(retrieved.statusCode).toBe(404);

    const updated = await app.inject({
      method: "PATCH",
      url: `/notes/${created.id}`,
      headers,
      payload: { title: "Stolen" },
    });
    expect(updated.statusCode).toBe(404);

    const deleted = await app.inject({
      method: "DELETE",
      url: `/notes/${created.id}`,
      headers,
    });
    expect(deleted.statusCode).toBe(404);
    await expect(listNotesFor(firstUser.id)).resolves.toContainEqual(created);
  });

  it("links directionally to owned manual and attachment notes", async () => {
    const manualTarget = await createNoteFor(firstUser.id, "Manual target");
    const attachmentTarget = await noteService.createAttachment(firstUser, {
      stream: Readable.from([Buffer.from("%PDF-1.7\n")]),
      filename: "target.pdf",
      declaredMediaType: "application/pdf",
    });
    createdNoteIds.push(attachmentTarget.id);

    const source = await noteService.create(firstUser, {
      title: "Source",
      content: `See [[note:${manualTarget.id}]] and [[note:${attachmentTarget.id}]].`,
    });
    createdNoteIds.push(source.id);

    await expect(noteService.get(firstUser, source.id)).resolves.toMatchObject({
      content: source.content,
    });
    await expect(
      noteService.get(firstUser, manualTarget.id),
    ).resolves.toMatchObject({
      content: "Manual target content",
    });
  });

  it("allows links across collections", async () => {
    const [sourceCollection, targetCollection] = await database.db
      .insert(collections)
      .values([
        { userId: firstUser.id, name: `Source ${randomUUID()}` },
        { userId: firstUser.id, name: `Target ${randomUUID()}` },
      ])
      .returning();
    if (!sourceCollection || !targetCollection) {
      throw new Error("Failed to create test collections");
    }
    createdCollectionIds.push(sourceCollection.id, targetCollection.id);

    const target = await noteService.create(firstUser, {
      title: "Other collection",
      content: "Target content",
      collectionIds: [targetCollection.id],
    });
    createdNoteIds.push(target.id);
    const source = await noteService.create(firstUser, {
      title: "Source collection",
      content: `Cross collection [[note:${target.id}]]`,
      collectionIds: [sourceCollection.id],
    });
    createdNoteIds.push(source.id);

    await expect(noteService.get(firstUser, source.id)).resolves.toMatchObject({
      content: `Cross collection [[note:${target.id}]]`,
    });
  });

  it("rejects links to another user's note on create and update", async () => {
    const privateTarget = await createNoteFor(secondUser.id, "Private target");
    const source = await createNoteFor(firstUser.id, "Owned source");

    const createResponse = await app.inject({
      method: "POST",
      url: "/notes",
      headers: { "x-development-user-id": firstUser.id },
      payload: {
        title: "Invalid source",
        content: `Do not expose [[note:${privateTarget.id}]]`,
      },
    });
    expect(createResponse.statusCode).toBe(400);
    expect(createResponse.json()).toMatchObject({
      message: "Invalid note link",
    });

    const updateResponse = await app.inject({
      method: "PATCH",
      url: `/notes/${source.id}`,
      headers: { "x-development-user-id": firstUser.id },
      payload: { content: `Do not expose [[note:${privateTarget.id}]]` },
    });
    expect(updateResponse.statusCode).toBe(400);
    expect(updateResponse.json()).toMatchObject({
      message: "Invalid note link",
    });
  });

  it("keeps tokens stable when a target is renamed or deleted", async () => {
    const target = await createNoteFor(firstUser.id, "Original target");
    const source = await noteService.create(firstUser, {
      title: "Stable source",
      content: `Reference [[note:${target.id}]]`,
    });
    createdNoteIds.push(source.id);

    await noteService.update(firstUser, target.id, { title: "Renamed target" });
    await expect(noteService.get(firstUser, source.id)).resolves.toMatchObject({
      content: `Reference [[note:${target.id}]]`,
    });

    await noteService.delete(firstUser, target.id);
    await expect(noteService.get(firstUser, source.id)).resolves.toMatchObject({
      content: `Reference [[note:${target.id}]]`,
    });
  });
});
