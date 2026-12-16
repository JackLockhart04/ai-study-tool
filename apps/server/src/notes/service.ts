import { extractNoteLinkIds } from "@ai-study-tool/shared";
import type {
  AttachmentNote,
  CreateNoteRequest,
  ManualNote,
  Note,
  UpdateNoteRequest,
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
  create(user: UserScope, input: CreateNoteRequest): Promise<ManualNote>;
  createAttachment(
    user: UserScope,
    input: StoreAttachmentInput,
  ): Promise<AttachmentNote>;
  get(user: UserScope, noteId: string): Promise<Note>;
  list(user: UserScope): Promise<Note[]>;
  listForCollection(user: UserScope, collectionId: string): Promise<Note[]>;
  update(
    user: UserScope,
    noteId: string,
    input: UpdateNoteRequest,
  ): Promise<ManualNote>;
  delete(user: UserScope, noteId: string): Promise<void>;
  downloadAttachment(
    user: UserScope,
    noteId: string,
  ): Promise<{ attachment: AttachmentNote; content: NodeJS.ReadableStream }>;
}

function httpError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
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

  if (!general) throw new Error("Failed to ensure General collection");
  return general;
}

type NoteRow = typeof notes.$inferSelect;
type AttachmentRow = typeof noteAttachments.$inferSelect;

function toNote(
  row: NoteRow,
  collectionIds: string[],
  attachment?: AttachmentRow,
): Note {
  const base = {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    collectionIds,
  };

  if (row.type === "attachment") {
    if (!attachment) throw new Error("Attachment note metadata is missing");
    return {
      ...base,
      type: "attachment",
      filename: attachment.filename,
      mediaType: attachment.mediaType as AttachmentNote["mediaType"],
      sizeBytes: attachment.sizeBytes,
    };
  }

  if (row.content === null) throw new Error("Manual note content is missing");
  return { ...base, type: "manual", content: row.content };
}

export function createNoteService(
  database: Database,
  attachmentStorage: AttachmentStorage,
): NoteService {
  async function validateLinkTargets(
    user: UserScope,
    content: string,
  ): Promise<void> {
    const linkIds = extractNoteLinkIds(content);
    if (linkIds.length === 0) return;

    const targets = await database
      .select({ userId: notes.userId })
      .from(notes)
      .where(inArray(notes.id, linkIds));

    if (targets.some((target) => target.userId !== user.id)) {
      throw httpError(400, "Invalid note link");
    }
  }

  async function validateNamedCollectionIds(
    user: UserScope,
    collectionIds: string[],
  ): Promise<string[]> {
    const uniqueIds = [...new Set(collectionIds)];
    if (uniqueIds.length === 0) return [];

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
      throw httpError(400, "Invalid collection selection");
    }
    return uniqueIds;
  }

  async function membershipsFor(noteIds: string[]) {
    const rows = await database
      .select()
      .from(noteCollections)
      .where(inArray(noteCollections.noteId, noteIds));
    const byNoteId = new Map<string, string[]>();
    for (const row of rows) {
      const existing = byNoteId.get(row.noteId) ?? [];
      existing.push(row.collectionId);
      byNoteId.set(row.noteId, existing);
    }
    return byNoteId;
  }

  async function hydrate(noteRows: NoteRow[]): Promise<Note[]> {
    if (noteRows.length === 0) return [];
    const noteIds = noteRows.map((note) => note.id);
    const [attachmentRows, memberships] = await Promise.all([
      database
        .select()
        .from(noteAttachments)
        .where(inArray(noteAttachments.noteId, noteIds)),
      membershipsFor(noteIds),
    ]);
    const attachments = new Map(
      attachmentRows.map((attachment) => [attachment.noteId, attachment]),
    );
    return noteRows.map((note) =>
      toNote(note, memberships.get(note.id) ?? [], attachments.get(note.id)),
    );
  }

  async function ownedNote(user: UserScope, noteId: string): Promise<NoteRow> {
    const [note] = await database
      .select()
      .from(notes)
      .where(and(eq(notes.id, noteId), eq(notes.userId, user.id)))
      .limit(1);
    if (!note) throw httpError(404, "Note was not found");
    return note;
  }

  async function listNotes(
    user: UserScope,
    collectionId?: string,
  ): Promise<Note[]> {
    let rows: NoteRow[];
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
      if (!ownedCollection) throw httpError(404, "Collection was not found");

      const joined = await database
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
      rows = joined.map((row) => row.note);
    } else {
      rows = await database
        .select()
        .from(notes)
        .where(eq(notes.userId, user.id))
        .orderBy(asc(notes.createdAt), asc(notes.id));
    }
    return hydrate(rows);
  }

  return {
    async create(user, input) {
      await validateLinkTargets(user, input.content);
      const namedCollectionIds = await validateNamedCollectionIds(
        user,
        input.collectionIds ?? [],
      );
      const general = await ensureGeneralCollection(database, user);
      const assignedCollectionIds =
        namedCollectionIds.length > 0 ? namedCollectionIds : [general.id];
      const created = await database.transaction(async (transaction) => {
        const [note] = await transaction
          .insert(notes)
          .values({
            userId: user.id,
            type: "manual",
            title: input.title,
            content: input.content,
          })
          .returning();
        if (!note) throw new Error("Failed to create note");
        await transaction.insert(noteCollections).values(
          assignedCollectionIds.map((collectionId) => ({
            noteId: note.id,
            collectionId,
          })),
        );
        return note;
      });
      return toNote(created, assignedCollectionIds) as ManualNote;
    },

    async createAttachment(user, input) {
      const general = await ensureGeneralCollection(database, user);
      const stored = await attachmentStorage.store(input);
      try {
        const created = await database.transaction(async (transaction) => {
          const [note] = await transaction
            .insert(notes)
            .values({
              userId: user.id,
              type: "attachment",
              title: stored.filename,
              content: null,
            })
            .returning();
          if (!note) throw new Error("Failed to create attachment note");
          const [attachment] = await transaction
            .insert(noteAttachments)
            .values({ noteId: note.id, ...stored })
            .returning();
          if (!attachment) throw new Error("Failed to create file metadata");
          await transaction
            .insert(noteCollections)
            .values({ noteId: note.id, collectionId: general.id });
          return { note, attachment };
        });
        return toNote(
          created.note,
          [general.id],
          created.attachment,
        ) as AttachmentNote;
      } catch (error) {
        await attachmentStorage.remove(stored.storageKey);
        throw error;
      }
    },

    async get(user, noteId) {
      const note = await ownedNote(user, noteId);
      const [hydrated] = await hydrate([note]);
      if (!hydrated) throw new Error("Failed to hydrate note");
      return hydrated;
    },

    async list(user) {
      return listNotes(user);
    },

    async listForCollection(user, collectionId) {
      return listNotes(user, collectionId);
    },

    async update(user, noteId, input) {
      const note = await ownedNote(user, noteId);
      if (note.type !== "manual") {
        throw httpError(400, "Attachment notes cannot be edited");
      }
      if (input.content !== undefined) {
        await validateLinkTargets(user, input.content);
      }
      const [updated] = await database
        .update(notes)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(notes.id, note.id), eq(notes.userId, user.id)))
        .returning();
      if (!updated) throw new Error("Failed to update note");
      const [hydrated] = await hydrate([updated]);
      if (hydrated?.type !== "manual") {
        throw new Error("Failed to hydrate manual note");
      }
      return hydrated;
    },

    async delete(user, noteId) {
      const note = await ownedNote(user, noteId);
      const [attachment] =
        note.type === "attachment"
          ? await database
              .select()
              .from(noteAttachments)
              .where(eq(noteAttachments.noteId, note.id))
              .limit(1)
          : [];
      await database
        .delete(notes)
        .where(and(eq(notes.id, note.id), eq(notes.userId, user.id)));
      if (attachment) await attachmentStorage.remove(attachment.storageKey);
    },

    async downloadAttachment(user, noteId) {
      const note = await ownedNote(user, noteId);
      if (note.type !== "attachment") {
        throw httpError(404, "Note was not found");
      }
      const [attachment] = await database
        .select()
        .from(noteAttachments)
        .where(eq(noteAttachments.noteId, note.id))
        .limit(1);
      if (!attachment) throw httpError(404, "Note was not found");
      return {
        attachment: toNote(note, [], attachment) as AttachmentNote,
        content: await attachmentStorage.open(attachment.storageKey),
      };
    },
  };
}
