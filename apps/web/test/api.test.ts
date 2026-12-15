import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createNote,
  getAttachmentBlob,
  getAttachmentUploadPolicy,
  listNotes,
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
  FakeXMLHttpRequest.instances.length = 0;
});

describe("notes API client", () => {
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

  it("rejects an unsuccessful response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 500 })),
    );

    await expect(listNotes()).rejects.toThrow("Request failed with status 500");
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
        headers: {
          "x-development-user-id": "00000000-0000-4000-8000-000000000001",
        },
      },
    );
  });
});
