import { Readable } from "node:stream";
import {
  collectionResponseSchema,
  createNoteResponseSchema,
  listCollectionsResponseSchema,
  listNotesResponseSchema,
  noteCollectionsResponseSchema,
} from "@ai-study-tool/shared";
import { and, eq, inArray } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { buildApp } from "../src/app.js";
import type { AttachmentStorage } from "../src/attachments/storage.js";
import { createCollectionService } from "../src/collections/service.js";
import { createDatabase } from "../src/db/client.js";
import {
  collections,
  noteAttachments,
  notes,
  users,
} from "../src/db/schema.js";
import { createNoteService } from "../src/notes/service.js";

const databaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl =
  databaseUrl ??
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";

const firstUser = {
  id: "20000000-0000-4000-8000-000000000001",
  displayName: "Collections User One",
};
const secondUser = {
  id: "20000000-0000-4000-8000-000000000002",
  displayName: "Collections User Two",
};

describe.skipIf(!databaseUrl)("collections API integration", () => {
  const database = createDatabase(testDatabaseUrl);
  const remove = vi.fn().mockResolvedValue(undefined);
  const attachmentStorage: AttachmentStorage = {
    store: vi.fn().mockRejectedValue(new Error("Not used in these tests")),
    open: vi.fn(async () => Readable.from([])),
    remove,
  };
  const noteService = createNoteService(database.db, attachmentStorage);
  const collectionService = createCollectionService(
    database.db,
    attachmentStorage,
  );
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
      collectionService,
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
    await database.db
      .delete(notes)
      .where(inArray(notes.userId, [firstUser.id, secondUser.id]));
    await database.db
      .delete(collections)
      .where(
        and(
          inArray(collections.userId, [firstUser.id, secondUser.id]),
          eq(collections.isGeneral, false),
        ),
      );
    remove.mockClear();
  });

  afterAll(async () => {
    await database.db
      .delete(users)
      .where(inArray(users.id, [firstUser.id, secondUser.id]));
    await app.close();
    await database.close();
  });

  function headers(userId = firstUser.id) {
    return { "x-development-user-id": userId };
  }

  async function createCollection(name: string, userId = firstUser.id) {
    const response = await app.inject({
      method: "POST",
      url: "/collections",
      headers: headers(userId),
      payload: { name },
    });
    expect(response.statusCode).toBe(201);
    return collectionResponseSchema.parse(response.json());
  }

  async function createNote(
    title: string,
    collectionIds?: string[],
    userId = firstUser.id,
  ) {
    const response = await app.inject({
      method: "POST",
      url: "/notes",
      headers: headers(userId),
      payload: { title, content: `${title} content`, collectionIds },
    });
    expect(response.statusCode).toBe(201);
    return createNoteResponseSchema.parse(response.json());
  }

  async function listCollections(userId = firstUser.id) {
    const response = await app.inject({
      method: "GET",
      url: "/collections",
      headers: headers(userId),
    });
    expect(response.statusCode).toBe(200);
    return listCollectionsResponseSchema.parse(response.json()).collections;
  }

  async function listCollectionNotes(path: string, userId = firstUser.id) {
    const response = await app.inject({
      method: "GET",
      url: path,
      headers: headers(userId),
    });
    expect(response.statusCode).toBe(200);
    return listNotesResponseSchema.parse(response.json()).notes;
  }

  it("returns virtual All notes, General, then named collections alphabetically", async () => {
    await createCollection("Zoology");
    await createCollection("algebra");

    const listed = await listCollections();
    expect(listed.map((collection) => collection.name)).toEqual([
      "All notes",
      "General",
      "algebra",
      "Zoology",
    ]);
    expect(listed[0]).toEqual({ kind: "all", name: "All notes" });

    const persistedAllNotes = await database.db
      .select()
      .from(collections)
      .where(eq(collections.name, "All notes"));
    expect(persistedAllNotes).toEqual([]);
  });

  it("validates names and enforces case-insensitive uniqueness per user", async () => {
    const biology = await createCollection("  Biology  ");
    expect(biology.name).toBe("Biology");

    const duplicate = await app.inject({
      method: "POST",
      url: "/collections",
      headers: headers(),
      payload: { name: "biology" },
    });
    expect(duplicate.statusCode).toBe(409);

    await createCollection("biology", secondUser.id);

    for (const name of [" ", "general", "GENERAL"]) {
      const invalid = await app.inject({
        method: "POST",
        url: "/collections",
        headers: headers(),
        payload: { name },
      });
      expect(invalid.statusCode).toBe(400);
    }
  });

  it("maintains General while allowing several named memberships", async () => {
    const biology = await createCollection("Biology");
    const chemistry = await createCollection("Chemistry");
    const general = (await listCollections()).find(
      (collection) => collection.kind === "general",
    );
    expect(general?.kind).toBe("general");
    if (general?.kind !== "general") throw new Error("Missing General");

    const unassigned = await createNote("Unassigned");
    const assigned = await createNote("Assigned", [biology.id, chemistry.id]);
    expect(unassigned.collectionIds).toEqual([general.id]);
    expect(assigned.collectionIds).toEqual(
      expect.arrayContaining([biology.id, chemistry.id]),
    );
    expect(assigned.collectionIds).not.toContain(general.id);

    const allNotes = await listCollectionNotes("/collections/all/notes");
    expect(allNotes.map((note) => note.id)).toEqual(
      expect.arrayContaining([unassigned.id, assigned.id]),
    );
    await expect(
      listCollectionNotes(`/collections/${general.id}/notes`),
    ).resolves.toMatchObject([{ id: unassigned.id }]);

    const namedOnly = await app.inject({
      method: "PUT",
      url: `/notes/${unassigned.id}/collections`,
      headers: headers(),
      payload: { collectionIds: [biology.id] },
    });
    expect(noteCollectionsResponseSchema.parse(namedOnly.json())).toEqual({
      collectionIds: [biology.id],
    });
    await expect(
      listCollectionNotes(`/collections/${general.id}/notes`),
    ).resolves.toEqual([]);

    const restored = await app.inject({
      method: "PUT",
      url: `/notes/${unassigned.id}/collections`,
      headers: headers(),
      payload: { collectionIds: [] },
    });
    expect(noteCollectionsResponseSchema.parse(restored.json())).toEqual({
      collectionIds: [general.id],
    });
  });

  it("keeps General non-deletable and non-renamable", async () => {
    const general = (await listCollections()).find(
      (collection) => collection.kind === "general",
    );
    if (general?.kind !== "general") throw new Error("Missing General");

    const rename = await app.inject({
      method: "PATCH",
      url: `/collections/${general.id}`,
      headers: headers(),
      payload: { name: "Renamed" },
    });
    expect(rename.statusCode).toBe(400);

    const deletion = await app.inject({
      method: "DELETE",
      url: `/collections/${general.id}`,
      headers: headers(),
    });
    expect(deletion.statusCode).toBe(400);
    await expect(listCollections()).resolves.toContainEqual(general);
  });

  it("scopes collection and membership operations to the current user", async () => {
    const firstCollection = await createCollection("Private");
    const secondCollection = await createCollection("Other", secondUser.id);
    const firstNote = await createNote("First note");

    expect(await listCollections(secondUser.id)).not.toContainEqual(
      firstCollection,
    );
    expect(await listCollections()).not.toContainEqual(secondCollection);

    const foreignMembership = await app.inject({
      method: "PUT",
      url: `/notes/${firstNote.id}/collections`,
      headers: headers(),
      payload: { collectionIds: [secondCollection.id] },
    });
    expect(foreignMembership.statusCode).toBe(400);

    const foreignRename = await app.inject({
      method: "PATCH",
      url: `/collections/${firstCollection.id}`,
      headers: headers(secondUser.id),
      payload: { name: "Stolen" },
    });
    expect(foreignRename.statusCode).toBe(404);

    const foreignNotes = await app.inject({
      method: "GET",
      url: `/collections/${firstCollection.id}/notes`,
      headers: headers(secondUser.id),
    });
    expect(foreignNotes.statusCode).toBe(404);

    const foreignDeletion = await app.inject({
      method: "DELETE",
      url: `/collections/${firstCollection.id}`,
      headers: headers(secondUser.id),
    });
    expect(foreignDeletion.statusCode).toBe(404);
    await expect(listCollections()).resolves.toContainEqual(firstCollection);
  });

  it("deletes exclusive notes and preserves notes shared with another collection", async () => {
    const first = await createCollection("First");
    const second = await createCollection("Second");
    const exclusive = await createNote("Exclusive", [first.id]);
    const shared = await createNote("Shared", [first.id, second.id]);
    const storageKey = "exclusive-storage-key";
    await database.db
      .update(notes)
      .set({
        type: "attachment",
        title: "exclusive.pdf",
        content: null,
      })
      .where(eq(notes.id, exclusive.id));
    await database.db.insert(noteAttachments).values({
      noteId: exclusive.id,
      filename: "exclusive.pdf",
      mediaType: "application/pdf",
      sizeBytes: 10,
      storageKey,
    });

    const response = await app.inject({
      method: "DELETE",
      url: `/collections/${first.id}`,
      headers: headers(),
    });
    expect(response.statusCode).toBe(204);

    const remaining = await listCollectionNotes("/collections/all/notes");
    expect(remaining.map((note) => note.id)).toContain(shared.id);
    expect(remaining.map((note) => note.id)).not.toContain(exclusive.id);
    await expect(
      listCollectionNotes(`/collections/${second.id}/notes`),
    ).resolves.toMatchObject([{ id: shared.id }]);
    expect(remove).toHaveBeenCalledWith(storageKey);
  });
});
