import type {
  Attachment,
  CreateNoteRequest,
  Note,
} from "@ai-study-tool/shared";
import { and, asc, eq, inArray } from "drizzle-orm";
import type {
  AttachmentStorage,
  StoreAttachmentInput,
} from "../attachments/storage.js";
import type { createDatabase } from "../db/client.js";
import {
  collections,
  noteAttachments,
  noteCollections,
  notes,
} from "../db/schema.js";

type Database = ReturnType<typeof createDatabase>["db"];

export interface UserScope {
  id: string;
}

export interface NoteService {
  create(user: UserScope, input: CreateNoteRequest): Promise<Note>;
  list(user: UserScope): Promise<Note[]>;
  listForCollection(user: UserScope, collectionId: string): Promise<Note[]>;
  uploadAttachment(
    user: UserScope,
    noteId: string,
    input: StoreAttachmentInput,
  ): Promise<Attachment>;
  downloadAttachment(
    user: UserScope,
    noteId: string,
    attachmentId: string,
  ): Promise<{ attachment: Attachment; content: NodeJS.ReadableStream }>;
}

function notFound(): Error & { statusCode: number } {
  return Object.assign(new Error("Note attachment was not found"), {
    statusCode: 404,
  });
}

function toNote(
  row: typeof notes.$inferSelect,
  collectionIds: string[] = [],
): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    attachments: [],
    collectionIds,
  };
}

export async function ensureGeneralCollection(
  database: Database,
  user: UserScope,
): Promise<typeof collections.$inferSelect> {
  await database
    .insert(collections)
    .values({ userId: user.id, name: "General", isGeneral: true })
    .onConflictDoNothing();

  const [general] = await database
    .select()
    .from(collections)
    .where(
      and(eq(collections.userId, user.id), eq(collections.isGeneral, true)),
    )
    .limit(1);

  if (!general) {
    throw new Error("Failed to ensure General collection");
  }

  return general;
}

function toAttachment(row: typeof noteAttachments.$inferSelect): Attachment {
  return {
    id: row.id,
    noteId: row.noteId,
    filename: row.filename,
    mediaType: row.mediaType as Attachment["mediaType"],
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createNoteService(
  database: Database,
  attachmentStorage: AttachmentStorage,
): NoteService {
  async function validateNamedCollectionIds(
    user: UserScope,
    collectionIds: string[],
  ): Promise<string[]> {
    const uniqueIds = [...new Set(collectionIds)];

    if (uniqueIds.length === 0) {
      return [];
    }

    const ownedCollections = await database
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.userId, user.id),
          eq(collections.isGeneral, false),
          inArray(collections.id, uniqueIds),
        ),
      );

    if (ownedCollections.length !== uniqueIds.length) {
      throw Object.assign(new Error("Invalid collection selection"), {
        statusCode: 400,
      });
    }

    return uniqueIds;
  }

  async function listNotes(
    user: UserScope,
    collectionId?: string,
  ): Promise<Note[]> {
    let noteRows: (typeof notes.$inferSelect)[];

    if (collectionId) {
      const [ownedCollection] = await database
        .select({ id: collections.id })
        .from(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.userId, user.id),
          ),
        )
        .limit(1);

      if (!ownedCollection) {
        throw Object.assign(new Error("Collection was not found"), {
          statusCode: 404,
        });
      }

      const rows = await database
        .select({ note: notes })
        .from(notes)
        .innerJoin(noteCollections, eq(noteCollections.noteId, notes.id))
        .where(
          and(
            eq(notes.userId, user.id),
            eq(noteCollections.collectionId, collectionId),
          ),
        )
        .orderBy(asc(notes.createdAt), asc(notes.id));
      noteRows = rows.map((row) => row.note);
    } else {
      noteRows = await database
        .select()
        .from(notes)
        .where(eq(notes.userId, user.id))
        .orderBy(asc(notes.createdAt), asc(notes.id));
    }

    if (noteRows.length === 0) {
      return [];
    }

    const noteIds = noteRows.map((note) => note.id);
    const [attachmentRows, membershipRows] = await Promise.all([
      database
        .select()
        .from(noteAttachments)
        .where(inArray(noteAttachments.noteId, noteIds))
        .orderBy(asc(noteAttachments.createdAt), asc(noteAttachments.id)),
      database
        .select()
        .from(noteCollections)
        .where(inArray(noteCollections.noteId, noteIds)),
    ]);
    const attachmentsByNoteId = new Map<string, Attachment[]>();
    const collectionsByNoteId = new Map<string, string[]>();

    for (const attachment of attachmentRows.map(toAttachment)) {
      const existing = attachmentsByNoteId.get(attachment.noteId) ?? [];
      existing.push(attachment);
      attachmentsByNoteId.set(attachment.noteId, existing);
    }

    for (const membership of membershipRows) {
      const existing = collectionsByNoteId.get(membership.noteId) ?? [];
      existing.push(membership.collectionId);
      collectionsByNoteId.set(membership.noteId, existing);
    }

    return noteRows.map((note) => ({
      ...toNote(note, collectionsByNoteId.get(note.id) ?? []),
      attachments: attachmentsByNoteId.get(note.id) ?? [],
    }));
  }

  return {
    async create(user, input) {
      const namedCollectionIds = await validateNamedCollectionIds(
        user,
        input.collectionIds ?? [],
      );
      const general = await ensureGeneralCollection(database, user);
      const assignedCollectionIds =
        namedCollectionIds.length > 0 ? namedCollectionIds : [general.id];
      const note = await database.transaction(async (transaction) => {
        const [createdNote] = await transaction
          .insert(notes)
          .values({
            userId: user.id,
            title: input.title,
            content: input.content,
          })
          .returning();

        if (!createdNote) {
          throw new Error("Failed to create note");
        }

        await transaction.insert(noteCollections).values(
          assignedCollectionIds.map((collectionId) => ({
            noteId: createdNote.id,
            collectionId,
          })),
        );

        return createdNote;
      });

      if (!note) {
        throw new Error("Failed to create note");
      }

      return toNote(note, assignedCollectionIds);
    },

    async list(user) {
      return listNotes(user);
    },

    async listForCollection(user, collectionId) {
      return listNotes(user, collectionId);
    },

    async uploadAttachment(user, noteId, input) {
      const [ownedNote] = await database
        .select({ id: notes.id })
        .from(notes)
        .where(and(eq(notes.id, noteId), eq(notes.userId, user.id)))
        .limit(1);

      if (!ownedNote) {
        throw notFound();
      }

      const stored = await attachmentStorage.store(input);

      try {
        const [attachment] = await database
          .insert(noteAttachments)
          .values({ noteId, ...stored })
          .returning();

        if (!attachment) {
          throw new Error("Failed to create attachment metadata");
        }

        return toAttachment(attachment);
      } catch (error) {
        await attachmentStorage.remove(stored.storageKey);
        throw error;
      }
    },

    async downloadAttachment(user, noteId, attachmentId) {
      const [row] = await database
        .select({ attachment: noteAttachments })
        .from(noteAttachments)
        .innerJoin(notes, eq(noteAttachments.noteId, notes.id))
        .where(
          and(
            eq(noteAttachments.id, attachmentId),
            eq(noteAttachments.noteId, noteId),
            eq(notes.userId, user.id),
          ),
        )
        .limit(1);

      if (!row) {
        throw notFound();
      }

      return {
        attachment: toAttachment(row.attachment),
        content: await attachmentStorage.open(row.attachment.storageKey),
      };
    },
  };
}
