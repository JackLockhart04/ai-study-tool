import {
  type AttachmentNote,
  type AttachmentUploadPolicy,
  createNoteRequestSchema,
  type Note,
} from "@ai-study-tool/shared";
import { type FormEvent, useRef, useState } from "react";
import { createNote } from "./api";
import { AttachmentUpload } from "./NoteAttachments";

export function NoteComposer({
  collectionIds,
  linkTargets,
  attachmentPolicy,
  onCreated,
  onAttachmentUploaded,
}: {
  collectionIds: string[];
  linkTargets: Note[];
  attachmentPolicy: AttachmentUploadPolicy | undefined;
  onCreated: (note: Note) => void;
  onAttachmentUploaded: (note: AttachmentNote) => void | Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [linkTargetId, setLinkTargetId] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const contentInput = useRef<HTMLTextAreaElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const input = createNoteRequestSchema.safeParse({
      title,
      content,
      collectionIds,
    });
    if (!input.success) {
      setError("Enter a title between 1 and 200 characters.");
      return;
    }

    setIsSaving(true);
    try {
      const note = await createNote(input.data);
      onCreated(note);
      setTitle("");
      setContent("");
    } catch {
      setError("The note could not be saved. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function insertNoteLink() {
    if (!linkTargetId) return;
    const input = contentInput.current;
    const selectionStart = input?.selectionStart ?? content.length;
    const selectionEnd = input?.selectionEnd ?? selectionStart;
    const token = `[[note:${linkTargetId}]]`;
    setContent(
      `${content.slice(0, selectionStart)}${token}${content.slice(selectionEnd)}`,
    );
    setLinkTargetId("");
    requestAnimationFrame(() => {
      input?.focus();
      const caret = selectionStart + token.length;
      input?.setSelectionRange(caret, caret);
    });
  }

  return (
    <section className="h-fit rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl shadow-black/20 lg:sticky lg:top-8">
      <h2 className="text-xl font-semibold">Add study material</h2>
      <p className="mt-2 text-sm text-slate-400">
        Create a manual note or upload a supported study file.
      </p>
      <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
        <div>
          <label
            className="block text-sm font-medium text-slate-200"
            htmlFor="note-title"
          >
            Title
          </label>
          <input
            id="note-title"
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            value={title}
            maxLength={200}
            onChange={(event) => {
              setTitle(event.target.value);
              setError("");
            }}
            placeholder="e.g. Photosynthesis review"
          />
        </div>
        <div>
          <label
            className="block text-sm font-medium text-slate-200"
            htmlFor="note-content"
          >
            Note
          </label>
          <textarea
            id="note-content"
            ref={contentInput}
            className="mt-2 min-h-40 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Write your study notes here…"
          />
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="note-link-target">
              Note to link
            </label>
            <select
              id="note-link-target"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 disabled:opacity-60"
              value={linkTargetId}
              disabled={linkTargets.length === 0}
              onChange={(event) => setLinkTargetId(event.target.value)}
            >
              <option value="">
                {linkTargets.length === 0
                  ? "No notes available"
                  : "Choose a note to link"}
              </option>
              {linkTargets.map((note) => (
                <option key={note.id} value={note.id}>
                  {note.title} ({note.type})
                </option>
              ))}
            </select>
            <button
              className="rounded-lg border border-sky-700 px-3 py-2 text-sm font-semibold text-sky-300 disabled:opacity-60"
              type="button"
              disabled={!linkTargetId}
              onClick={insertNoteLink}
            >
              Insert link
            </button>
          </div>
        </div>
        {error ? (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="w-full rounded-lg bg-sky-500 px-4 py-2.5 font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
          type="submit"
          disabled={isSaving}
        >
          {isSaving ? "Saving…" : "Save note"}
        </button>
      </form>
      <AttachmentUpload
        policy={attachmentPolicy}
        onUploaded={onAttachmentUploaded}
      />
      {!attachmentPolicy ? (
        <p className="mt-3 text-xs text-amber-300" role="status">
          File uploads are temporarily unavailable.
        </p>
      ) : null}
    </section>
  );
}
