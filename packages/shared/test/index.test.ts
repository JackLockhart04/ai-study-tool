import { describe, expect, it } from "vitest";
import {
  collectionSchema,
  createCollectionRequestSchema,
  attachmentMediaTypes,
  attachmentSchema,
  attachmentUploadPolicySchema,
  createNoteRequestSchema,
  createNoteResponseSchema,
  healthResponseSchema,
  listNotesResponseSchema,
  noteSchema,
  uploadAttachmentResponseSchema,
} from "../src/index.js";

describe("healthResponseSchema", () => {
  it("accepts a healthy response", () => {
    expect(healthResponseSchema.parse({ status: "ok" })).toEqual({
      status: "ok",
    });
  });

  it("rejects an invalid status", () => {
    expect(() =>
      healthResponseSchema.parse({ status: "unavailable" }),
    ).toThrow();
  });
});

const attachment = {
  id: "00000000-0000-4000-8000-000000000010",
  noteId: "00000000-0000-4000-8000-000000000020",
  filename: "lecture.pdf",
  mediaType: "application/pdf",
  sizeBytes: 1024,
  createdAt: "2026-12-13T12:00:00.000Z",
};

describe("attachmentSchema", () => {
  it("accepts supported attachment metadata", () => {
    expect(attachmentSchema.parse(attachment)).toEqual(attachment);
  });

  it("rejects unsupported media types", () => {
    expect(() =>
      attachmentSchema.parse({ ...attachment, mediaType: "text/plain" }),
    ).toThrow();
  });

  it.each([
    ["an invalid attachment ID", { id: "not-a-uuid" }],
    ["an invalid note ID", { noteId: "not-a-uuid" }],
    ["a blank filename", { filename: " " }],
    ["an overlong filename", { filename: "a".repeat(256) }],
    ["a negative size", { sizeBytes: -1 }],
    ["an invalid timestamp", { createdAt: "yesterday" }],
  ])("rejects %s", (_case, override) => {
    expect(() =>
      attachmentSchema.parse({ ...attachment, ...override }),
    ).toThrow();
  });

  it("uses the attachment schema for upload responses", () => {
    expect(uploadAttachmentResponseSchema.parse(attachment)).toEqual(
      attachment,
    );
  });
});

describe("attachmentUploadPolicySchema", () => {
  it("accepts the runtime attachment policy", () => {
    expect(
      attachmentUploadPolicySchema.parse({
        maxSizeBytes: 25 * 1024 * 1024,
        mediaTypes: attachmentMediaTypes,
      }),
    ).toEqual({
      maxSizeBytes: 25 * 1024 * 1024,
      mediaTypes: attachmentMediaTypes,
    });
  });

  it("rejects an invalid upload limit", () => {
    expect(() =>
      attachmentUploadPolicySchema.parse({
        maxSizeBytes: 0,
        mediaTypes: attachmentMediaTypes,
      }),
    ).toThrow();
  });

  it("rejects unsupported upload media types", () => {
    expect(() =>
      attachmentUploadPolicySchema.parse({
        maxSizeBytes: 1024,
        mediaTypes: ["text/plain"],
      }),
    ).toThrow();
  });
});

describe("noteSchema", () => {
  const note = {
    id: attachment.noteId,
    title: "Lecture",
    content: "Review the slides",
    createdAt: attachment.createdAt,
    updatedAt: attachment.createdAt,
    attachments: [attachment],
    collectionIds: ["00000000-0000-4000-8000-000000000030"],
  };

  it("includes attachment metadata", () => {
    expect(noteSchema.parse(note).attachments).toEqual([attachment]);
  });

  it.each([
    ["a blank title", { title: " " }],
    ["an overlong title", { title: "a".repeat(201) }],
    ["an invalid created timestamp", { createdAt: "today" }],
    ["an invalid updated timestamp", { updatedAt: "tomorrow" }],
    ["missing attachments", { attachments: undefined }],
  ])("rejects %s", (_case, override) => {
    expect(() => noteSchema.parse({ ...note, ...override })).toThrow();
  });

  it("validates create-note requests and responses", () => {
    expect(
      createNoteRequestSchema.parse({
        title: "  Lecture  ",
        content: note.content,
      }),
    ).toEqual({ title: "Lecture", content: note.content });
    expect(createNoteResponseSchema.parse(note)).toEqual(note);
  });

  it("rejects invalid create-note requests", () => {
    expect(() =>
      createNoteRequestSchema.parse({ title: "", content: note.content }),
    ).toThrow();
    expect(() =>
      createNoteRequestSchema.parse({ title: note.title }),
    ).toThrow();
  });

  it("validates empty and populated note lists", () => {
    expect(listNotesResponseSchema.parse({ notes: [] })).toEqual({ notes: [] });
    expect(listNotesResponseSchema.parse({ notes: [note] })).toEqual({
      notes: [note],
    });
  });

  it("rejects malformed note lists", () => {
    expect(() =>
      listNotesResponseSchema.parse({ notes: [attachment] }),
    ).toThrow();
  });
});

describe("collection schemas", () => {
  it("distinguishes All notes from persisted collections", () => {
    expect(collectionSchema.parse({ kind: "all", name: "All notes" })).toEqual({
      kind: "all",
      name: "All notes",
    });
    expect(
      collectionSchema.parse({
        id: "00000000-0000-4000-8000-000000000030",
        kind: "general",
        name: "General",
      }),
    ).toMatchObject({ kind: "general", name: "General" });
  });

  it("trims names and reserves General", () => {
    expect(
      createCollectionRequestSchema.parse({ name: "  Biology  " }),
    ).toEqual({ name: "Biology" });
    expect(() =>
      createCollectionRequestSchema.parse({ name: "general" }),
    ).toThrow();
  });
});
