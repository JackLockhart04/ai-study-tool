import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createCollection,
  createNote,
  deleteCollection,
  getAttachmentBlob,
  getAttachmentUploadPolicy,
  getNote,
  listCollectionNotes,
  listCollections,
  listNotes,
  renameCollection,
  replaceNoteCollections,
  setAuthenticationFailureHandler,
  updateNote,
  uploadAttachment,
} from "../src/api";

const note = {
  id: "00000000-0000-4000-8000-000000000010",
  type: "manual" as const,
  title: "Study plan",
  content: "Review chapter one",
  createdAt: "2026-12-12T12:00:00.000Z",
  updatedAt: "2026-12-12T12:00:00.000Z",
  collectionIds: ["00000000-0000-4000-8000-000000000030"],
};

const attachment = {
  id: "00000000-0000-4000-8000-000000000011",
  type: "attachment" as const,
  title: "lecture.pdf",
  filename: "lecture.pdf",
  mediaType: "application/pdf",
  sizeBytes: 128,
  createdAt: "2026-12-13T12:00:00.000Z",
  updatedAt: "2026-12-13T12:00:00.000Z",
  collectionIds: ["00000000-0000-4000-8000-000000000030"],
};

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];

  readonly upload = new EventTarget();
  readonly requestHeaders = new Map<string, string>();
  readonly events = new EventTarget();
  method = "";
  url = "";
  status = 0;
  response: unknown;
  responseType: XMLHttpRequestResponseType = "";
  body?: Document | XMLHttpRequestBodyInit | null;

  constructor() {
    FakeXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.requestHeaders.set(name, value);
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    this.events.addEventListener(type, listener);
  }

  send(body?: Document | XMLHttpRequestBodyInit | null) {
    this.body = body;
  }

  emitProgress(loaded: number, total: number) {
    this.upload.dispatchEvent(
      Object.assign(new Event("progress"), {
        lengthComputable: true,
        loaded,
        total,
      }),
    );
  }

  respond(status: number, response: unknown) {
    this.status = status;
    this.response = response;
    this.events.dispatchEvent(new Event("load"));
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  FakeXMLHttpRequest.instances.length = 0;
});

describe("notes API client", () => {
  it("manages collections", async () => {
    const collection = {
      id: "00000000-0000-4000-8000-000000000030",
      kind: "named",
      name: "Biology",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            collections: [{ kind: "all", name: "All notes" }, collection],
          }),
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(collection)))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...collection, name: "Chemistry" })),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(listCollections()).resolves.toHaveProperty(
      "collections[1].name",
      "Biology",
    );
    await expect(createCollection({ name: "Biology" })).resolves.toEqual(
      collection,
    );
    await expect(
      renameCollection(collection.id, { name: "Chemistry" }),
    ).resolves.toHaveProperty("name", "Chemistry");
    await expect(deleteCollection(collection.id)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      `/api/collections/${collection.id}`,
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("lists notes for the configured development user", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ notes: [note] })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(listNotes()).resolves.toEqual({ notes: [note] });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/notes",
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-development-user-id": "00000000-0000-4000-8000-000000000001",
        }),
      }),
    );
  });

  it("creates a plain-text note", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(note), {
        status: 201,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createNote({ title: note.title, content: note.content }),
    ).resolves.toEqual(note);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/notes",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ title: note.title, content: note.content }),
      }),
    );
  });

  it("loads and updates notes and collection memberships", async () => {
    const updated = { ...note, title: "Updated study plan" };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ notes: [note] })))
      .mockResolvedValueOnce(new Response(JSON.stringify(note)))
      .mockResolvedValueOnce(new Response(JSON.stringify(updated)))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ collectionIds: note.collectionIds })),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listCollectionNotes("all")).resolves.toEqual({
      notes: [note],
    });
    await expect(getNote(note.id)).resolves.toEqual(note);
    await expect(
      updateNote(note.id, { title: updated.title }),
    ).resolves.toEqual(updated);
    await expect(
      replaceNoteCollections(note.id, { collectionIds: note.collectionIds }),
    ).resolves.toEqual({ collectionIds: note.collectionIds });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/collections/all/notes",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      `/api/notes/${note.id}/collections`,
      expect.objectContaining({ method: "PUT" }),
    );
  });

  it("rejects an unsuccessful response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 500 })),
    );

    await expect(listNotes()).rejects.toThrow("Request failed with status 500");
  });

  it("reports authentication failures to the application boundary", async () => {
    const handler = vi.fn();
    const clearHandler = setAuthenticationFailureHandler(handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 403 })),
    );

    await expect(listNotes()).rejects.toThrow("Request failed with status 403");
    expect(handler).toHaveBeenCalledWith(403);
    clearHandler();
  });

  it("uses same-origin cookies without a development header in Clerk mode", async () => {
    vi.stubEnv("VITE_AUTH_MODE", "clerk");
    vi.resetModules();
    const clerkApi = await import("../src/api");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ notes: [] })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(clerkApi.listNotes()).resolves.toEqual({ notes: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/notes",
      expect.objectContaining({ credentials: "same-origin", headers: {} }),
    );
  });

  it("loads the runtime attachment policy", async () => {
    const policy = {
      maxSizeBytes: 4096,
      mediaTypes: ["application/pdf"],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(policy))),
    );

    await expect(getAttachmentUploadPolicy()).resolves.toEqual(policy);
  });

  it("uploads an attachment and reports progress", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const onProgress = vi.fn();
    const file = new File(["pdf"], attachment.filename, {
      type: attachment.mediaType,
    });

    const result = uploadAttachment(file, onProgress);
    const xhr = FakeXMLHttpRequest.instances[0];

    if (!xhr) {
      throw new Error("Expected an XMLHttpRequest instance");
    }

    xhr.emitProgress(1, 2);
    xhr.respond(201, attachment);

    await expect(result).resolves.toEqual(attachment);
    expect(onProgress).toHaveBeenCalledWith(50);
    expect(xhr).toMatchObject({
      method: "POST",
      url: "/api/notes/attachments",
    });
    expect(xhr.requestHeaders.get("x-development-user-id")).toBe(
      "00000000-0000-4000-8000-000000000001",
    );
    expect(xhr.withCredentials).toBe(true);
    expect((xhr.body as FormData).get("file")).toEqual(file);
  });

  it("downloads an attachment with the development user header", async () => {
    const blob = new Blob(["pdf"], { type: attachment.mediaType });
    const fetchMock = vi.fn().mockResolvedValue(new Response(blob));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAttachmentBlob(attachment.id)).resolves.toEqual(blob);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/notes/${attachment.id}/content`,
      {
        credentials: "same-origin",
        headers: {
          "x-development-user-id": "00000000-0000-4000-8000-000000000001",
        },
      },
    );
  });
});
