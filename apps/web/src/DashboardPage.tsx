import {
  createCollectionRequestSchema,
  type Collection,
} from "@ai-study-tool/shared";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  ApiError,
  createCollection,
  deleteCollection,
  listCollections,
  renameCollection,
} from "./api";

type PersistedCollection = Exclude<Collection, { kind: "all" }>;

function collectionHref(collection: Collection): string {
  return collection.kind === "all"
    ? "/collections/all"
    : `/collections/${collection.id}`;
}

export function DashboardPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      setCollections((await listCollections()).collections);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => void load(), [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const input = createCollectionRequestSchema.safeParse({ name });
    if (!input.success) {
      setFormError(
        name.trim().toLowerCase() === "general"
          ? "General is reserved for unassigned notes."
          : "Enter a collection name between 1 and 100 characters.",
      );
      return;
    }
    setIsCreating(true);
    try {
      await createCollection(input.data);
      setName("");
      await load();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 409
          ? "A collection with that name already exists."
          : "The collection could not be created. Try again.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRename(collection: PersistedCollection) {
    const nextName = window.prompt("Rename collection", collection.name);
    if (nextName === null || nextName.trim() === collection.name) return;
    setActionError("");
    const input = createCollectionRequestSchema.safeParse({ name: nextName });
    if (!input.success) {
      setActionError(
        "Enter a unique name between 1 and 100 characters. General is reserved.",
      );
      return;
    }
    try {
      await renameCollection(collection.id, input.data);
      await load();
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.status === 409
          ? "A collection with that name already exists."
          : "The collection could not be renamed. Try again.",
      );
    }
  }

  async function handleDelete(collection: PersistedCollection) {
    const confirmed = window.confirm(
      `Delete “${collection.name}”? Notes that belong only to this collection will also be deleted.`,
    );
    if (!confirmed) return;
    setActionError("");
    try {
      await deleteCollection(collection.id);
      await load();
    } catch {
      setActionError("The collection could not be deleted. Try again.");
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Collections</h1>
          <p className="mt-3 max-w-2xl text-slate-400">
            Keep study material together without duplicating your notes.
          </p>
        </div>
        <form
          className="flex w-full max-w-md gap-2"
          onSubmit={handleCreate}
          noValidate
        >
          <label className="sr-only" htmlFor="collection-name">
            Collection name
          </label>
          <input
            id="collection-name"
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-slate-100 placeholder:text-slate-600"
            value={name}
            maxLength={100}
            onChange={(event) => {
              setName(event.target.value);
              setFormError("");
            }}
            placeholder="New collection"
          />
          <button
            className="rounded-lg bg-sky-500 px-4 py-2.5 font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
            disabled={isCreating}
            type="submit"
          >
            {isCreating ? "Creating…" : "Create"}
          </button>
        </form>
      </div>
      {formError ? (
        <p className="mt-3 text-right text-sm text-rose-300" role="alert">
          {formError}
        </p>
      ) : null}
      {actionError ? (
        <p className="mt-6 text-sm text-rose-300" role="alert">
          {actionError}
        </p>
      ) : null}

      {status === "loading" ? (
        <p className="mt-10 text-slate-400" role="status">
          Loading collections…
        </p>
      ) : null}
      {status === "error" ? (
        <div
          className="mt-10 rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6"
          role="alert"
        >
          <p className="text-rose-200">Your collections could not be loaded.</p>
          <button
            className="mt-4 font-semibold text-sky-300"
            type="button"
            onClick={() => void load()}
          >
            Try again
          </button>
        </div>
      ) : null}
      {status === "ready" ? (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <li
              className="flex min-h-44 flex-col rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-lg shadow-black/10"
              key={collection.kind === "all" ? "all" : collection.id}
            >
              <p className="text-xs font-semibold tracking-wide text-sky-400 uppercase">
                {collection.kind === "all"
                  ? "Every note"
                  : collection.kind === "general"
                    ? "System collection"
                    : "Collection"}
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                <a
                  className="hover:text-sky-300"
                  href={collectionHref(collection)}
                >
                  {collection.name}
                </a>
              </h2>
              <p className="mt-2 flex-1 text-sm text-slate-400">
                {collection.kind === "all"
                  ? "Browse all of your study material."
                  : collection.kind === "general"
                    ? "Notes that are not assigned to a named collection."
                    : "Open this collection to view and add notes."}
              </p>
              {collection.kind === "named" ? (
                <div className="mt-5 flex gap-4 text-sm font-semibold">
                  <button
                    className="text-sky-400 hover:text-sky-300"
                    type="button"
                    onClick={() => void handleRename(collection)}
                  >
                    Rename
                  </button>
                  <button
                    className="text-rose-400 hover:text-rose-300"
                    type="button"
                    onClick={() => void handleDelete(collection)}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
