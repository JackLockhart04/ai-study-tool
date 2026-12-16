import {
  type AttachmentNote,
  type AttachmentUploadPolicy,
  createNoteRequestSchema,
  type Note,
} from "@ai-study-tool/shared";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  createNote,
  getAttachmentUploadPolicy,
  getHealth,
  listNotes,
} from "./api";
import { AttachmentActions, AttachmentUpload } from "./NoteAttachments";
import { resolveNoteContent } from "./note-links";

type HealthStatus = "checking" | "available" | "unavailable";
type NotesStatus = "loading" | "ready" | "error";
type PolicyStatus = "loading" | "ready" | "error";

const healthLabels: Record<HealthStatus, string> = {
  checking: "Checking backend…",
  available: "Backend available",
  unavailable: "Backend unavailable",
};

const healthDotClasses: Record<HealthStatus, string> = {
  checking: "bg-amber-400",
  available: "bg-emerald-400",
  unavailable: "bg-rose-400",
};

const noteDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function ManualNoteContent({
  content,
  notes,
}: {
  content: string;
  notes: Note[];
}) {
  const linkOccurrences = new Map<string, number>();

  return (
    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">
      {resolveNoteContent(content, notes).map((segment) => {
        if (segment.type === "text") return segment.text;
        const occurrence = (linkOccurrences.get(segment.noteId) ?? 0) + 1;
        linkOccurrences.set(segment.noteId, occurrence);

        return (
          <span
            className={
              segment.missing
                ? "font-medium text-slate-500 italic"
                : "rounded bg-sky-950 px-1.5 py-0.5 font-medium text-sky-300"
            }
            data-note-id={segment.noteId}
            key={`${segment.noteId}-${occurrence}`}
          >
            {segment.title}
          </span>
        );
      })}
    </p>
  );
}

export function App() {
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("checking");
  const [notesStatus, setNotesStatus] = useState<NotesStatus>("loading");
  const [policyStatus, setPolicyStatus] = useState<PolicyStatus>("loading");
  const [attachmentPolicy, setAttachmentPolicy] =
    useState<AttachmentUploadPolicy>();
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [linkTargetId, setLinkTargetId] = useState("");
  const [validationError, setValidationError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const contentInput = useRef<HTMLTextAreaElement>(null);

  const checkHealth = useCallback(async () => {
    setHealthStatus("checking");

    try {
      await getHealth();
      setHealthStatus("available");
    } catch {
      setHealthStatus("unavailable");
    }
  }, []);

  const loadNotes = useCallback(async () => {
    setNotesStatus("loading");

    try {
      const response = await listNotes();
      setNotes(response.notes);
      setNotesStatus("ready");
    } catch {
      setNotesStatus("error");
    }
  }, []);

  const loadAttachmentPolicy = useCallback(async () => {
    setPolicyStatus("loading");

    try {
      setAttachmentPolicy(await getAttachmentUploadPolicy());
      setPolicyStatus("ready");
    } catch {
      setAttachmentPolicy(undefined);
      setPolicyStatus("error");
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    void loadNotes();
    void loadAttachmentPolicy();
  }, [checkHealth, loadAttachmentPolicy, loadNotes]);

  function handleAttachmentUploaded(note: AttachmentNote) {
    setNotes((currentNotes) => [...currentNotes, note]);
    setNotesStatus("ready");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    setSubmitError("");

    const input = createNoteRequestSchema.safeParse({ title, content });

    if (!input.success) {
      setValidationError("Enter a title between 1 and 200 characters.");
      return;
    }

    setIsSaving(true);

    try {
      const note = await createNote(input.data);
      setNotes((currentNotes) => [...currentNotes, note]);
      setNotesStatus("ready");
      setTitle("");
      setContent("");
    } catch {
      setSubmitError("The note could not be saved. Try again.");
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
    <main className="min-h-screen bg-slate-950 px-5 py-8 text-slate-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-6 border-b border-slate-800 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-sky-400 uppercase">
              AI Study Tool
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight">
              Your notes
            </h1>
            <p className="mt-3 max-w-2xl text-slate-400">
              Capture what you are learning and keep your study material in one
              place.
            </p>
          </div>

          <div
            className="flex items-center gap-2 text-sm text-slate-300"
            role="status"
            aria-live="polite"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${healthDotClasses[healthStatus]}`}
              aria-hidden="true"
            />
            <span>{healthLabels[healthStatus]}</span>
            {healthStatus === "unavailable" ? (
              <button
                className="ml-2 font-medium text-sky-400 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                type="button"
                onClick={() => void checkHealth()}
              >
                Retry
              </button>
            ) : null}
          </div>
        </header>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
          <section aria-labelledby="notes-heading">
            <div className="flex items-center justify-between">
              <h2 id="notes-heading" className="text-xl font-semibold">
                Saved notes
              </h2>
              {notesStatus === "ready" && notes.length > 0 ? (
                <span className="text-sm text-slate-500">
                  {notes.length} {notes.length === 1 ? "note" : "notes"}
                </span>
              ) : null}
            </div>

            {policyStatus === "loading" ? (
              <p className="mt-4 text-sm text-slate-500" role="status">
                Loading upload options…
              </p>
            ) : null}

            {policyStatus === "error" ? (
              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-900/60 bg-amber-950/30 px-4 py-3"
                role="alert"
              >
                <p className="text-sm text-amber-200">
                  File uploads are temporarily unavailable.
                </p>
                <button
                  className="text-sm font-semibold text-amber-300 hover:text-amber-200"
                  type="button"
                  onClick={() => void loadAttachmentPolicy()}
                >
                  Try again
                </button>
              </div>
            ) : null}

            {notesStatus === "loading" ? (
              <div
                className="mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400"
                role="status"
              >
                Loading notes…
              </div>
            ) : null}

            {notesStatus === "error" ? (
              <div
                className="mt-4 rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6"
                role="alert"
              >
                <p className="font-medium text-rose-200">
                  Your notes could not be loaded.
                </p>
                <button
                  className="mt-4 rounded-lg bg-rose-400 px-4 py-2 text-sm font-semibold text-rose-950 transition hover:bg-rose-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
                  type="button"
                  onClick={() => void loadNotes()}
                >
                  Try again
                </button>
              </div>
            ) : null}

            {notesStatus === "ready" && notes.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
                <h3 className="font-medium text-slate-200">No notes yet</h3>
                <p className="mt-2 text-sm text-slate-400">
                  Create your first note with the form on this page.
                </p>
              </div>
            ) : null}

            {notesStatus === "ready" && notes.length > 0 ? (
              <ul className="mt-4 space-y-4">
                {notes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-lg shadow-black/10"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="text-lg font-semibold text-slate-100">
                        {note.title}
                      </h3>
                      <time
                        className="shrink-0 text-xs text-slate-500"
                        dateTime={note.createdAt}
                      >
                        {noteDateFormatter.format(new Date(note.createdAt))}
                      </time>
                    </div>
                    {note.type === "manual" && note.content ? (
                      <ManualNoteContent content={note.content} notes={notes} />
                    ) : note.type === "manual" ? (
                      <p className="mt-4 text-sm text-slate-500 italic">
                        No content
                      </p>
                    ) : (
                      <AttachmentActions note={note} />
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section
            className="h-fit rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl shadow-black/20 lg:sticky lg:top-8"
            aria-labelledby="create-note-heading"
          >
            <h2 id="create-note-heading" className="text-xl font-semibold">
              Create a note
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Add a title and any plain-text study notes you want to remember.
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
                  type="text"
                  value={title}
                  maxLength={200}
                  aria-describedby={validationError ? "title-error" : undefined}
                  aria-invalid={Boolean(validationError)}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setValidationError("");
                  }}
                  placeholder="e.g. Photosynthesis review"
                />
                <div className="mt-2 flex justify-between gap-4 text-xs">
                  {validationError ? (
                    <p id="title-error" className="text-rose-300" role="alert">
                      {validationError}
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="shrink-0 text-slate-500">
                    {title.length}/200
                  </span>
                </div>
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
                  className="mt-2 min-h-48 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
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
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                    value={linkTargetId}
                    disabled={notes.length === 0}
                    onChange={(event) => setLinkTargetId(event.target.value)}
                  >
                    <option value="">
                      {notes.length === 0
                        ? "No notes available"
                        : "Choose a note to link"}
                    </option>
                    {notes.map((note) => (
                      <option key={note.id} value={note.id}>
                        {note.title} ({note.type})
                      </option>
                    ))}
                  </select>
                  <button
                    className="rounded-lg border border-sky-700 px-3 py-2 text-sm font-semibold text-sky-300 transition hover:border-sky-500 hover:text-sky-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                    type="button"
                    disabled={!linkTargetId}
                    onClick={insertNoteLink}
                  >
                    Insert link
                  </button>
                </div>
              </div>

              {submitError ? (
                <p className="text-sm text-rose-300" role="alert">
                  {submitError}
                </p>
              ) : null}

              <button
                className="w-full rounded-lg bg-sky-500 px-4 py-2.5 font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                type="submit"
                disabled={isSaving}
              >
                {isSaving ? "Saving…" : "Save note"}
              </button>
            </form>
            <AttachmentUpload
              policy={attachmentPolicy}
              onUploaded={handleAttachmentUploaded}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
