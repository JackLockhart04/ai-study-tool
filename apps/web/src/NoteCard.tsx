import type { Note } from "@ai-study-tool/shared";
import { attachmentTypeLabel, formatAttachmentSize } from "./attachment-utils";
import { ManualNoteContent } from "./ManualNoteContent";

const noteDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function NoteCard({ note, notes }: { note: Note; notes: Note[] }) {
  return (
    <li className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-lg shadow-black/10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-sky-400 uppercase">
            {note.type === "manual" ? "Manual note" : "Attachment note"}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-slate-100">
            <a className="hover:text-sky-300" href={`/notes/${note.id}`}>
              {note.title}
            </a>
          </h3>
        </div>
        <time
          className="shrink-0 text-xs text-slate-500"
          dateTime={note.updatedAt}
        >
          {noteDateFormatter.format(new Date(note.updatedAt))}
        </time>
      </div>
      {note.type === "manual" && note.content ? (
        <div className="mt-4 line-clamp-4">
          <ManualNoteContent content={note.content} notes={notes} />
        </div>
      ) : note.type === "manual" ? (
        <p className="mt-4 text-sm text-slate-500 italic">No content</p>
      ) : (
        <p className="mt-4 text-sm text-slate-400">
          {attachmentTypeLabel(note.mediaType)} ·{" "}
          {formatAttachmentSize(note.sizeBytes)}
        </p>
      )}
    </li>
  );
}
