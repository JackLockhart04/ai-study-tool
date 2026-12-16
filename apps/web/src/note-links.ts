import { parseNoteContent, type Note } from "@ai-study-tool/shared";

export type ResolvedNoteContentSegment =
  | { type: "text"; text: string }
  | { type: "link"; noteId: string; title: string; missing: boolean };

export function resolveNoteContent(
  content: string,
  notes: Pick<Note, "id" | "title">[],
): ResolvedNoteContentSegment[] {
  const titles = new Map(notes.map((note) => [note.id, note.title]));

  return parseNoteContent(content).map((segment) => {
    if (segment.type === "text") return segment;
    const title = titles.get(segment.noteId);
    return {
      ...segment,
      title: title ?? "Deleted note",
      missing: title === undefined,
    };
  });
}
