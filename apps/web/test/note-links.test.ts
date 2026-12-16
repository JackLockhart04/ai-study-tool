import { describe, expect, it } from "vitest";
import { resolveNoteContent } from "../src/note-links";

const targetId = "00000000-0000-4000-8000-000000000010";

describe("resolveNoteContent", () => {
  it("uses the target's current title", () => {
    expect(
      resolveNoteContent(`Review [[note:${targetId}]]`, [
        { id: targetId, title: "Renamed target" },
      ]),
    ).toEqual([
      { type: "text", text: "Review " },
      {
        type: "link",
        noteId: targetId,
        title: "Renamed target",
        missing: false,
      },
    ]);
  });

  it("labels a missing target as deleted", () => {
    expect(resolveNoteContent(`Review [[note:${targetId}]]`, [])).toEqual([
      { type: "text", text: "Review " },
      {
        type: "link",
        noteId: targetId,
        title: "Deleted note",
        missing: true,
      },
    ]);
  });
});
