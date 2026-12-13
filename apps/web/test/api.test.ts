import { afterEach, describe, expect, it, vi } from "vitest";
import { createNote, listNotes } from "../src/api";

const note = {
  id: "00000000-0000-4000-8000-000000000010",
  title: "Study plan",
  content: "Review chapter one",
  createdAt: "2026-12-12T12:00:00.000Z",
  updatedAt: "2026-12-12T12:00:00.000Z",
  attachments: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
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
});
