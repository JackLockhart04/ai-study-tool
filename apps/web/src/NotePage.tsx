import type { Collection, Note } from "@ai-study-tool/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  getNote,
  listCollections,
  listNotes,
  replaceNoteCollections,
  updateNote,
} from "./api";
import { AttachmentActions } from "./NoteAttachments";
import { ManualNoteContent } from "./ManualNoteContent";

type PersistedCollection = Exclude<Collection, { kind: "all" }>;

export function NotePage({ noteId }: { noteId: string }) {
  const [note, setNote] = useState<Note>();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [linkTargets, setLinkTargets] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>(
    [],
  );
  const [linkTargetId, setLinkTargetId] = useState("");
  const [status, setStatus] = useState<
    "loading" | "ready" | "error" | "missing"
  >("loading");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const contentInput = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [loadedNote, collectionResponse, notesResponse] = await Promise.all(
        [getNote(noteId), listCollections(), listNotes()],
      );
      setNote(loadedNote);
      setTitle(loadedNote.title);
      setContent(loadedNote.type === "manual" ? loadedNote.content : "");
      setCollections(collectionResponse.collections);
      setLinkTargets(notesResponse.notes);
      const namedIds = new Set(
        collectionResponse.collections
          .filter((item): item is PersistedCollection => item.kind === "named")
          .map((item) => item.id),
      );
      setSelectedCollectionIds(
        loadedNote.collectionIds.filter((id) => namedIds.has(id)),
      );
      setStatus("ready");
    } catch (loadError) {
      setStatus(
        loadError instanceof ApiError && loadError.status === 404
          ? "missing"
          : "error",
      );
    }
  }, [noteId]);

  useEffect(() => void load(), [load]);

  function toggleCollection(collectionId: string) {
    setMessage("");
    setSelectedCollectionIds((current) =>
      current.includes(collectionId)
        ? current.filter((id) => id !== collectionId)
        : [...current, collectionId],
    );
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

  async function save() {
    if (!note) return;
    setError("");
    setMessage("");
    if (
      note.type === "manual" &&
      (title.trim().length === 0 || title.trim().length > 200)
    ) {
      setError("Enter a title between 1 and 200 characters.");
      return;
    }
    setIsSaving(true);
    try {
      const updatedNote =
        note.type === "manual"
          ? await updateNote(note.id, { title, content })
          : note;
      const memberships = await replaceNoteCollections(note.id, {
        collectionIds: selectedCollectionIds,
      });
      const savedNote = {
        ...updatedNote,
        collectionIds: memberships.collectionIds,
      } as Note;
      setNote(savedNote);
      setTitle(savedNote.title);
      setLinkTargets((current) =>
        current.map((item) => (item.id === savedNote.id ? savedNote : item)),
      );
      setMessage("Note saved.");
    } catch {
      setError("The note could not be fully saved. Reload and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  if (status === "loading")
    return (
      <p className="text-slate-400" role="status">
        Loading note…
      </p>
    );
  if (status === "missing")
    return (
      <p className="text-slate-300">
        This note was not found.{" "}
        <a className="text-sky-300" href="/collections/all">
          Browse all notes
        </a>
        .
      </p>
    );
  if (status === "error" || !note) {
    return (
      <div
        className="rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6"
        role="alert"
      >
        <p className="text-rose-200">This note could not be loaded.</p>
        <button
          className="mt-4 font-semibold text-sky-300"
          type="button"
          onClick={() => void load()}
        >
          Try again
        </button>
      </div>
    );
  }

  const namedCollections = collections.filter(
    (item): item is PersistedCollection => item.kind === "named",
  );

  return (
    <div>
      <a
        className="text-sm font-semibold text-sky-400 hover:text-sky-300"
        href="/collections/all"
      >
        ← All notes
      </a>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <section>
          <p className="text-sm font-semibold tracking-[0.18em] text-sky-400 uppercase">
            {note.type === "manual" ? "Manual note" : "Attachment note"}
          </p>
          {note.type === "manual" ? (
            <div className="mt-4 space-y-5">
              <div>
                <label
                  className="block text-sm font-medium text-slate-200"
                  htmlFor="edit-note-title"
                >
                  Title
                </label>
                <input
                  id="edit-note-title"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-2xl font-semibold text-slate-100"
                  value={title}
                  maxLength={200}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setMessage("");
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-slate-200"
                  htmlFor="edit-note-content"
                >
                  Note
                </label>
                <textarea
                  id="edit-note-content"
                  ref={contentInput}
                  className="mt-2 min-h-80 w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 leading-6 text-slate-100"
                  value={content}
                  onChange={(event) => {
                    setContent(event.target.value);
                    setMessage("");
                  }}
                />
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <label className="sr-only" htmlFor="edit-note-link-target">
                    Note to link
                  </label>
                  <select
                    id="edit-note-link-target"
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
                    value={linkTargetId}
                    onChange={(event) => setLinkTargetId(event.target.value)}
                  >
                    <option value="">Choose a note to link</option>
                    {linkTargets.map((target) => (
                      <option key={target.id} value={target.id}>
                        {target.title} ({target.type})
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
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-3 text-sm font-semibold text-slate-300">
                  Rendered note
                </h2>
                {content ? (
                  <ManualNoteContent content={content} notes={linkTargets} />
                ) : (
                  <p className="text-sm text-slate-500 italic">No content</p>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <h1 className="text-3xl font-semibold">{note.title}</h1>
              <p className="mt-3 text-sm text-slate-400">
                Attachment contents are read-only.
              </p>
              <AttachmentActions note={note} />
            </div>
          )}
        </section>
        <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-900 p-6 lg:sticky lg:top-8">
          <h2 className="text-lg font-semibold">Collections</h2>
          <p className="mt-2 text-sm text-slate-400">
            With no named collection selected, this note belongs to General.
          </p>
          {namedCollections.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">
              No named collections yet.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {namedCollections.map((collection) => (
                <label
                  className="flex items-center gap-3 text-sm text-slate-200"
                  key={collection.id}
                >
                  <input
                    className="h-4 w-4 accent-sky-500"
                    type="checkbox"
                    checked={selectedCollectionIds.includes(collection.id)}
                    onChange={() => toggleCollection(collection.id)}
                  />
                  {collection.name}
                </label>
              ))}
            </div>
          )}
          {error ? (
            <p className="mt-5 text-sm text-rose-300" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="mt-5 text-sm text-emerald-300" role="status">
              {message}
            </p>
          ) : null}
          <button
            className="mt-6 w-full rounded-lg bg-sky-500 px-4 py-2.5 font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
            type="button"
            disabled={isSaving}
            onClick={() => void save()}
          >
            {isSaving ? "Saving…" : "Save note"}
          </button>
        </aside>
      </div>
    </div>
  );
}
