import type { CreateNoteRequest, Note } from "@ai-study-tool/shared";
import { asc, eq } from "drizzle-orm";
import type { createDatabase } from "../db/client.js";
import { notes } from "../db/schema.js";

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
      const rows = await database
        .select()
        .from(notes)
        .where(eq(notes.userId, user.id))
        .orderBy(asc(notes.createdAt), asc(notes.id));

      return rows.map(toNote);
    },
  };
}
