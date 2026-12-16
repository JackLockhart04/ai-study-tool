import type { AttachmentNote, Collection, Note } from "@ai-study-tool/shared";
import { useCallback, useEffect, useState } from "react";
import {
  getAttachmentUploadPolicy,
  listCollectionNotes,
  listCollections,
  listNotes,
  replaceNoteCollections,
} from "./api";
import { NoteCard } from "./NoteCard";
import { NoteComposer } from "./NoteComposer";

export function CollectionPage({
  collectionId,
}: {
  collectionId: string | "all";
}) {
  const [collection, setCollection] = useState<Collection>();
  const [notes, setNotes] = useState<Note[]>([]);
  const [linkTargets, setLinkTargets] = useState<Note[]>([]);
  const [policy, setPolicy] =
    useState<Awaited<ReturnType<typeof getAttachmentUploadPolicy>>>();
  const [status, setStatus] = useState<
    "loading" | "ready" | "error" | "missing"
  >("loading");
  const [uploadError, setUploadError] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [
        collectionResponse,
        notesResponse,
        allNotesResponse,
        uploadPolicy,
      ] = await Promise.all([
        listCollections(),
        listCollectionNotes(collectionId),
        listNotes(),
        getAttachmentUploadPolicy().catch(() => undefined),
      ]);
      const selected = collectionResponse.collections.find((item) =>
        collectionId === "all"
          ? item.kind === "all"
          : item.kind !== "all" && item.id === collectionId,
      );
      if (!selected) {
        setStatus("missing");
        return;
      }
      setCollection(selected);
      setNotes(notesResponse.notes);
      setLinkTargets(allNotesResponse.notes);
      setPolicy(uploadPolicy);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [collectionId]);

  useEffect(() => void load(), [load]);

  const namedCollectionIds =
    collection?.kind === "named" ? [collection.id] : [];

  function handleCreated(note: Note) {
    setNotes((current) => [...current, note]);
    setLinkTargets((current) => [...current, note]);
  }

  async function handleAttachmentUploaded(note: AttachmentNote) {
    setUploadError("");
    let assignedNote = note;
    if (collection?.kind === "named") {
      try {
        const memberships = await replaceNoteCollections(note.id, {
          collectionIds: [collection.id],
        });
        assignedNote = { ...note, collectionIds: memberships.collectionIds };
      } catch {
        setUploadError(
          "The file was uploaded to General but could not be added to this collection.",
        );
        setLinkTargets((current) => [...current, note]);
        return;
      }
    }
    handleCreated(assignedNote);
  }

  if (status === "loading")
    return (
      <p className="text-slate-400" role="status">
        Loading collection…
      </p>
    );
  if (status === "missing")
    return (
      <p className="text-slate-300">
        This collection was not found.{" "}
        <a className="text-sky-300" href="/">
          Return to collections
        </a>
        .
      </p>
    );
  if (status === "error" || !collection) {
    return (
      <div
        className="rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6"
        role="alert"
      >
        <p className="text-rose-200">This collection could not be loaded.</p>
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

  return (
    <div>
      <a
        className="text-sm font-semibold text-sky-400 hover:text-sky-300"
        href="/"
      >
        ← Collections
      </a>
      <div className="mt-5">
        <p className="text-sm font-semibold tracking-[0.18em] text-sky-400 uppercase">
          {collection.kind === "all" ? "Library" : "Collection"}
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          {collection.name}
        </h1>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <section aria-labelledby="notes-heading">
          <div className="flex items-center justify-between">
            <h2 id="notes-heading" className="text-xl font-semibold">
              Notes
            </h2>
            <span className="text-sm text-slate-500">
              {notes.length} {notes.length === 1 ? "note" : "notes"}
            </span>
          </div>
          {notes.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
              <h3 className="font-medium text-slate-200">No notes here yet</h3>
              <p className="mt-2 text-sm text-slate-400">
                Add your first note or study file.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-4">
              {notes.map((note) => (
                <NoteCard key={note.id} note={note} notes={linkTargets} />
              ))}
            </ul>
          )}
          {uploadError ? (
            <p className="mt-4 text-sm text-amber-300" role="alert">
              {uploadError}
            </p>
          ) : null}
        </section>
        <NoteComposer
          collectionIds={namedCollectionIds}
          linkTargets={linkTargets}
          attachmentPolicy={policy}
          onCreated={handleCreated}
          onAttachmentUploaded={handleAttachmentUploaded}
        />
      </div>
    </div>
  );
}
