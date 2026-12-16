import type { Note } from "@ai-study-tool/shared";
import { resolveNoteContent } from "./note-links";

export function ManualNoteContent({
  content,
  notes,
}: {
  content: string;
  notes: Pick<Note, "id" | "title">[];
}) {
  const linkOccurrences = new Map<string, number>();

  return (
    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">
      {resolveNoteContent(content, notes).map((segment) => {
        if (segment.type === "text") return segment.text;
        const occurrence = (linkOccurrences.get(segment.noteId) ?? 0) + 1;
        linkOccurrences.set(segment.noteId, occurrence);

        if (segment.missing) {
          return (
            <span
              className="font-medium text-slate-500 italic"
              data-note-id={segment.noteId}
              key={`${segment.noteId}-${occurrence}`}
            >
              {segment.title}
            </span>
          );
        }

        return (
          <a
            className="rounded bg-sky-950 px-1.5 py-0.5 font-medium text-sky-300 hover:text-sky-200"
            data-note-id={segment.noteId}
            href={`/notes/${segment.noteId}`}
            key={`${segment.noteId}-${occurrence}`}
          >
            {segment.title}
          </a>
        );
      })}
    </p>
  );
}
