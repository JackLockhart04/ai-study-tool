import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const noteType = pgEnum("note_type", ["manual", "attachment"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    authProvider: text("auth_provider"),
    authSubject: text("auth_subject"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("users_auth_identity_unique").on(
      table.authProvider,
      table.authSubject,
    ),
    check(
      "users_auth_identity_complete",
      sql`(${table.authProvider} IS NULL) = (${table.authSubject} IS NULL)`,
    ),
  ],
);

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  type: noteType("type").notNull(),
  content: text("content"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isGeneral: boolean("is_general").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("collections_user_name_unique").on(
      table.userId,
      sql`lower(${table.name})`,
    ),
    uniqueIndex("collections_one_general_per_user")
      .on(table.userId)
      .where(sql`${table.isGeneral} = true`),
    check("collections_name_not_blank", sql`length(btrim(${table.name})) > 0`),
    check(
      "collections_general_name",
      sql`(${table.isGeneral} = true AND ${table.name} = 'General') OR (${table.isGeneral} = false AND lower(${table.name}) <> 'general')`,
    ),
  ],
);

export const noteCollections = pgTable(
  "note_collections",
  {
    noteId: uuid("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.noteId, table.collectionId] }),
    index("note_collections_collection_id_index").on(table.collectionId),
  ],
);

export const noteAttachments = pgTable("note_attachments", {
  noteId: uuid("note_id")
    .primaryKey()
    .notNull()
    .references(() => notes.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  mediaType: text("media_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  storageKey: text("storage_key").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
