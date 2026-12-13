import { describe, expect, it } from "vitest";
import {
  attachmentSchema,
  healthResponseSchema,
  noteSchema,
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
});

describe("noteSchema", () => {
  it("includes attachment metadata", () => {
    expect(
      noteSchema.parse({
        id: attachment.noteId,
        title: "Lecture",
        content: "Review the slides",
        createdAt: attachment.createdAt,
        updatedAt: attachment.createdAt,
        attachments: [attachment],
      }).attachments,
    ).toEqual([attachment]);
  });
});
