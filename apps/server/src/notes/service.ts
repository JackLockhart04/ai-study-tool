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
import { noteAttachments, notes } from "../db/schema.js";

type Database = ReturnType<typeof createDatabase>["db"];

export interface UserScope {
  id: string;
}

export interface NoteService {
  create(user: UserScope, input: CreateNoteRequest): Promise<Note>;
  list(user: UserScope): Promise<Note[]>;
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

function toNote(row: typeof notes.$inferSelect): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    attachments: [],
  };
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
  return {
    async create(user, input) {
      const [note] = await database
        .insert(notes)
        .values({ userId: user.id, ...input })
        .returning();

      if (!note) {
        throw new Error("Failed to create note");
      }

      return toNote(note);
    },

    async list(user) {
      const noteRows = await database
        .select()
        .from(notes)
        .where(eq(notes.userId, user.id))
        .orderBy(asc(notes.createdAt), asc(notes.id));

      if (noteRows.length === 0) {
        return [];
      }

      const attachmentRows = await database
        .select()
        .from(noteAttachments)
        .where(
          inArray(
            noteAttachments.noteId,
            noteRows.map((note) => note.id),
          ),
        )
        .orderBy(asc(noteAttachments.createdAt), asc(noteAttachments.id));
      const attachmentsByNoteId = new Map<string, Attachment[]>();

      for (const attachment of attachmentRows.map(toAttachment)) {
        const existing = attachmentsByNoteId.get(attachment.noteId) ?? [];
        existing.push(attachment);
        attachmentsByNoteId.set(attachment.noteId, existing);
      }

      return noteRows.map((note) => ({
        ...toNote(note),
        attachments: attachmentsByNoteId.get(note.id) ?? [],
      }));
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
