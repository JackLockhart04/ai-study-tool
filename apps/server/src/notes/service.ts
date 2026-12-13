import type {
  Attachment,
  CreateNoteRequest,
  Note,
} from "@ai-study-tool/shared";
import { asc, eq, inArray } from "drizzle-orm";
import type { createDatabase } from "../db/client.js";
import { noteAttachments, notes } from "../db/schema.js";

type Database = ReturnType<typeof createDatabase>["db"];

export interface UserScope {
  id: string;
}

export interface NoteService {
  create(user: UserScope, input: CreateNoteRequest): Promise<Note>;
  list(user: UserScope): Promise<Note[]>;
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

export function createNoteService(database: Database): NoteService {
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
  };
}
