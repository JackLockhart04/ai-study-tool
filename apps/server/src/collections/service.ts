import type {
  Collection,
  CollectionResponse,
  CreateCollectionRequest,
  NoteCollectionsResponse,
  ReplaceNoteCollectionsRequest,
  UpdateCollectionRequest,
} from "@ai-study-tool/shared";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { AttachmentStorage } from "../attachments/storage.js";
import type { createDatabase } from "../db/client.js";
import {
  collections,
  noteAttachments,
  noteCollections,
  notes,
} from "../db/schema.js";
import { ensureGeneralCollection, type UserScope } from "../notes/service.js";

type Database = ReturnType<typeof createDatabase>["db"];

export interface CollectionService {
  list(user: UserScope): Promise<Collection[]>;
  create(
    user: UserScope,
    input: CreateCollectionRequest,
  ): Promise<CollectionResponse>;
  rename(
    user: UserScope,
    collectionId: string,
    input: UpdateCollectionRequest,
  ): Promise<CollectionResponse>;
  delete(user: UserScope, collectionId: string): Promise<void>;
  replaceNoteMemberships(
    user: UserScope,
    noteId: string,
    input: ReplaceNoteCollectionsRequest,
  ): Promise<NoteCollectionsResponse>;
}

function httpError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
}

function normalizeCollectionName(name: string): string {
  const normalized = name.trim();

  if (
    normalized.length === 0 ||
    normalized.length > 100 ||
    normalized.toLowerCase() === "general"
  ) {
    throw httpError(400, "Invalid collection name");
  }

  return normalized;
}

function isUniqueViolation(error: unknown): boolean {
  let candidate = error;

  while (typeof candidate === "object" && candidate !== null) {
    if ("code" in candidate && candidate.code === "23505") return true;
    candidate = "cause" in candidate ? candidate.cause : undefined;
  }

  return false;
}

function toCollection(
  row: typeof collections.$inferSelect,
): CollectionResponse {
  return {
    id: row.id,
    kind: row.isGeneral ? "general" : "named",
    name: row.name,
  };
}

export function createCollectionService(
  database: Database,
  attachmentStorage: AttachmentStorage,
): CollectionService {
  async function validateNamedIds(
    user: UserScope,
    collectionIds: string[],
  ): Promise<string[]> {
    const uniqueIds = [...new Set(collectionIds)];

    if (uniqueIds.length === 0) {
      return [];
    }

    const owned = await database
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.userId, user.id),
          eq(collections.isGeneral, false),
          inArray(collections.id, uniqueIds),
        ),
      );

    if (owned.length !== uniqueIds.length) {
      throw httpError(400, "Invalid collection selection");
    }

    return uniqueIds;
  }

  return {
    async list(user) {
      await ensureGeneralCollection(database, user);
      const rows = await database
        .select()
        .from(collections)
        .where(eq(collections.userId, user.id))
        .orderBy(
          sql`${collections.isGeneral} desc`,
          asc(sql`lower(${collections.name})`),
          asc(collections.id),
        );

      return [{ kind: "all", name: "All notes" }, ...rows.map(toCollection)];
    },

    async create(user, input) {
      const name = normalizeCollectionName(input.name);
      await ensureGeneralCollection(database, user);

      try {
        const [created] = await database
          .insert(collections)
          .values({ userId: user.id, name, isGeneral: false })
          .returning();

        if (!created) {
          throw new Error("Failed to create collection");
        }

        return toCollection(created);
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw httpError(409, "A collection with that name already exists");
        }
        throw error;
      }
    },

    async rename(user, collectionId, input) {
      const name = normalizeCollectionName(input.name);
      const [existing] = await database
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.userId, user.id),
          ),
        )
        .limit(1);

      if (!existing) {
        throw httpError(404, "Collection was not found");
      }
      if (existing.isGeneral) {
        throw httpError(400, "General cannot be renamed");
      }

      try {
        const [updated] = await database
          .update(collections)
          .set({ name })
          .where(eq(collections.id, existing.id))
          .returning();

        if (!updated) {
          throw new Error("Failed to rename collection");
        }

        return toCollection(updated);
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw httpError(409, "A collection with that name already exists");
        }
        throw error;
      }
    },

    async delete(user, collectionId) {
      const [existing] = await database
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.userId, user.id),
          ),
        )
        .limit(1);

      if (!existing) {
        throw httpError(404, "Collection was not found");
      }
      if (existing.isGeneral) {
        throw httpError(400, "General cannot be deleted");
      }

      const targetMemberships = await database
        .select({ noteId: noteCollections.noteId })
        .from(noteCollections)
        .innerJoin(notes, eq(notes.id, noteCollections.noteId))
        .where(
          and(
            eq(noteCollections.collectionId, existing.id),
            eq(notes.userId, user.id),
          ),
        );
      const targetNoteIds = targetMemberships.map((row) => row.noteId);
      let exclusiveNoteIds: string[] = [];
      let storageKeys: string[] = [];

      if (targetNoteIds.length > 0) {
        const membershipCounts = await database
          .select({
            noteId: noteCollections.noteId,
            count: sql<number>`count(*)::int`,
          })
          .from(noteCollections)
          .where(inArray(noteCollections.noteId, targetNoteIds))
          .groupBy(noteCollections.noteId);
        exclusiveNoteIds = membershipCounts
          .filter((row) => row.count === 1)
          .map((row) => row.noteId);

        if (exclusiveNoteIds.length > 0) {
          const attachments = await database
            .select({ storageKey: noteAttachments.storageKey })
            .from(noteAttachments)
            .where(inArray(noteAttachments.noteId, exclusiveNoteIds));
          storageKeys = attachments.map((row) => row.storageKey);
        }
      }

      await database.transaction(async (transaction) => {
        if (exclusiveNoteIds.length > 0) {
          await transaction
            .delete(notes)
            .where(
              and(
                eq(notes.userId, user.id),
                inArray(notes.id, exclusiveNoteIds),
              ),
            );
        }
        await transaction
          .delete(collections)
          .where(
            and(
              eq(collections.id, existing.id),
              eq(collections.userId, user.id),
            ),
          );
      });

      await Promise.all(
        storageKeys.map((key) => attachmentStorage.remove(key)),
      );
    },

    async replaceNoteMemberships(user, noteId, input) {
      const [ownedNote] = await database
        .select({ id: notes.id })
        .from(notes)
        .where(and(eq(notes.id, noteId), eq(notes.userId, user.id)))
        .limit(1);

      if (!ownedNote) {
        throw httpError(404, "Note was not found");
      }

      const namedIds = await validateNamedIds(user, input.collectionIds);
      const general = await ensureGeneralCollection(database, user);
      const assignedIds = namedIds.length > 0 ? namedIds : [general.id];

      await database.transaction(async (transaction) => {
        await transaction
          .delete(noteCollections)
          .where(eq(noteCollections.noteId, ownedNote.id));
        await transaction.insert(noteCollections).values(
          assignedIds.map((collectionId) => ({
            noteId: ownedNote.id,
            collectionId,
          })),
        );
      });

      return { collectionIds: assignedIds };
    },
  };
}
