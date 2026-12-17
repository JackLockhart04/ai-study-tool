import { randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  listNotesResponseSchema,
  uploadAttachmentResponseSchema,
} from "@ai-study-tool/shared";
import { eq, inArray } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { buildApp } from "../src/app.js";
import {
  type AttachmentStorage,
  createLocalAttachmentStorage,
} from "../src/attachments/storage.js";
import { createDatabase } from "../src/db/client.js";
import { notes, users } from "../src/db/schema.js";
import { createNoteService } from "../src/notes/service.js";

const databaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl =
  databaseUrl ??
  "postgresql://ai_study_tool:ai_study_tool@127.0.0.1:5432/ai_study_tool";

const firstUser = {
  id: "00000000-0000-4000-8000-000000000001",
  displayName: "Development User One",
};
const secondUser = {
  id: "00000000-0000-4000-8000-000000000002",
  displayName: "Development User Two",
};

const supportedFiles = [
  {
    filename: "lecture.pdf",
    mediaType: "application/pdf",
    content: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  },
  {
    filename: "reading.docx",
    mediaType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    content: Buffer.from(
      "UEsDBBQAAAAIABdujV2sbhJapAAAANwAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFyPMQ7CMAxFr1JlRdSIgQG1XdiBgQtYqdtGxHaUGCi3RwWpA/PXe0+/ub0TlWrmKKV1k1k6AhQ/EWOpNZHMHAfNjFZqzSMk9HccCfa73QG8ipHY1haH65rLk3IOPVVXzHZGptbBS3MPvfoHk1g9c3TV6Yct5dZhSjF4tKACT+n/mlsdhuBp5RdbyuqplCAjx3pdGINsFj10DXxPdR8AAAD//wMAUEsDBBQAAAAIABdujV0RXudMDwAAAAcAAAARAAAAd29yZC9kb2N1bWVudC54bWyyKcrPL9G3AwAAAP//AwBQSwECFAAUAAAACAAXbo1drG4SWqQAAADcAAAAEwAAAAAAAAAAAAAAAAAAAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFBLAQIUABQAAAAIABdujV0RXudMDwAAAAcAAAARAAAAAAAAAAAAAAAAANUAAAB3b3JkL2RvY3VtZW50LnhtbFBLBQYAAAAAAgACAIAAAAATAQAAAAA=",
      "base64",
    ),
  },
  {
    filename: "slides.pptx",
    mediaType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    content: Buffer.from(
      "UEsDBBQAAAAIABhujV1m6Z2qogAAAOEAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFyPsQ7CMAxEf6XKiogRAwNqu7ADAz9gpS5ExI6VmKr8PSoswHg63Xu69vJUqs3MSWrnbma6B6jhRozVZyWZOY25MFr1uVxBMdzxSrDdbHYQshiJrW1huL49TVRKHKg5Y7EjMnUOVA20UCUxtJjFz5xcc/gsF3nnUDXF8G5hkuFPu87jGAMNOTyYxPw3jNNP9IxRVosA+hbez/oXAAAA//8DAFBLAwQUAAAACAAYbo1dEV7nTA8AAAAHAAAAFAAAAHBwdC9wcmVzZW50YXRpb24ueG1ssinKzy/RtwMAAAD//wMAUEsBAhQAFAAAAAgAGG6NXWbpnaqiAAAA4QAAABMAAAAAAAAAAAAAAAAAAAAAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAAUAAAACAAYbo1dEV7nTA8AAAAHAAAAFAAAAAAAAAAAAAAAAADTAAAAcHB0L3ByZXNlbnRhdGlvbi54bWxQSwUGAAAAAAIAAgCDAAAAFAEAAAAA",
      "base64",
    ),
  },
] as const;

function multipartPayload(
  file: { filename: string; mediaType: string; content: Buffer },
  fieldname = "file",
) {
  const boundary = `attachment-${randomUUID()}`;
  return {
    body: Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fieldname}"; filename="${file.filename}"\r\nContent-Type: ${file.mediaType}\r\n\r\n`,
      ),
      file.content,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

describe.skipIf(!databaseUrl)("attachment note API integration", () => {
  const database = createDatabase(testDatabaseUrl);
  const storagePath = join(tmpdir(), `ai-study-attachments-${randomUUID()}`);
  const attachmentStorage = createLocalAttachmentStorage(storagePath, 1024);
  const service = createNoteService(database.db, attachmentStorage);
  const app = buildApp(
    {
      currentUserContext: {
        mode: "development",
        findUserById: async (id) => {
          const [user] = await database.db
            .select({ id: users.id, displayName: users.displayName })
            .from(users)
            .where(eq(users.id, id))
            .limit(1);
          return user;
        },
      },
      noteService: service,
      attachmentMaximumSizeBytes: 1024,
    },
    { logger: false },
  );

  beforeAll(async () => {
    await database.db
      .insert(users)
      .values([firstUser, secondUser])
      .onConflictDoNothing();
  });

  afterEach(async () => {
    await database.db
      .delete(notes)
      .where(inArray(notes.userId, [firstUser.id, secondUser.id]));
    await rm(storagePath, { recursive: true, force: true });
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  async function upload(userId: string, file = supportedFiles[0]) {
    const payload = multipartPayload(file);
    return app.inject({
      method: "POST",
      url: "/notes/attachments",
      headers: {
        "x-development-user-id": userId,
        "content-type": payload.contentType,
      },
      payload: payload.body,
    });
  }

  it.each(supportedFiles)(
    "creates, lists, retrieves, and downloads $filename",
    async (file) => {
      const response = await upload(firstUser.id, file);
      expect(response.statusCode).toBe(201);
      const note = uploadAttachmentResponseSchema.parse(response.json());
      expect(note).toMatchObject({
        type: "attachment",
        title: file.filename,
        filename: file.filename,
        mediaType: file.mediaType,
        sizeBytes: file.content.length,
      });
      expect(note.collectionIds).toHaveLength(1);

      const listResponse = await app.inject({
        method: "GET",
        url: "/notes",
        headers: { "x-development-user-id": firstUser.id },
      });
      expect(
        listNotesResponseSchema.parse(listResponse.json()).notes,
      ).toContainEqual(note);

      const getResponse = await app.inject({
        method: "GET",
        url: `/notes/${note.id}`,
        headers: { "x-development-user-id": firstUser.id },
      });
      expect(getResponse.json()).toEqual(note);

      const download = await app.inject({
        method: "GET",
        url: `/notes/${note.id}/content`,
        headers: { "x-development-user-id": firstUser.id },
      });
      expect(download.statusCode).toBe(200);
      expect(download.headers["content-type"]).toBe(file.mediaType);
      expect(download.headers["content-disposition"]).toContain(
        encodeURIComponent(file.filename),
      );
      expect(download.headers["x-content-type-options"]).toBe("nosniff");
      expect(download.rawPayload).toEqual(file.content);
    },
  );

  it("scopes attachment notes and content to their owner", async () => {
    const note = uploadAttachmentResponseSchema.parse(
      (await upload(firstUser.id)).json(),
    );
    const secondUsersList = await app.inject({
      method: "GET",
      url: "/notes",
      headers: { "x-development-user-id": secondUser.id },
    });
    expect(listNotesResponseSchema.parse(secondUsersList.json()).notes).toEqual(
      [],
    );
    for (const url of [`/notes/${note.id}`, `/notes/${note.id}/content`]) {
      const response = await app.inject({
        method: "GET",
        url,
        headers: { "x-development-user-id": secondUser.id },
      });
      expect(response.statusCode).toBe(404);
    }
    const deletion = await app.inject({
      method: "DELETE",
      url: `/notes/${note.id}`,
      headers: { "x-development-user-id": secondUser.id },
    });
    expect(deletion.statusCode).toBe(404);
  });

  it("keeps attachment contents read-only", async () => {
    const note = uploadAttachmentResponseSchema.parse(
      (await upload(firstUser.id)).json(),
    );
    const response = await app.inject({
      method: "PATCH",
      url: `/notes/${note.id}`,
      headers: { "x-development-user-id": firstUser.id },
      payload: { title: "Renamed" },
    });
    expect(response.statusCode).toBe(400);
  });

  it("does not expose manual notes through the attachment content route", async () => {
    const note = await service.create(firstUser, {
      title: "Manual note",
      content: "Manual content",
    });
    const response = await app.inject({
      method: "GET",
      url: `/notes/${note.id}/content`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(response.statusCode).toBe(404);
  });

  it("deletes the note and its stored file", async () => {
    const note = uploadAttachmentResponseSchema.parse(
      (await upload(firstUser.id)).json(),
    );
    await expect(readdir(storagePath)).resolves.toHaveLength(1);
    const response = await app.inject({
      method: "DELETE",
      url: `/notes/${note.id}`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(response.statusCode).toBe(204);
    await expect(readdir(storagePath)).resolves.toEqual([]);
  });

  it.each([
    {
      expected: 415,
      file: {
        filename: "notes.txt",
        mediaType: "text/plain",
        content: Buffer.from("plain text"),
      },
    },
    {
      expected: 413,
      file: {
        filename: "large.pdf",
        mediaType: "application/pdf",
        content: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(2048)]),
      },
    },
  ])(
    "rejects invalid uploads with $expected and cleans partial files",
    async ({ expected, file }) => {
      const response = await upload(firstUser.id, file);
      expect(response.statusCode).toBe(expected);
      await expect(readdir(storagePath)).resolves.toEqual([]);
    },
  );

  it("rejects malformed upload requests", async () => {
    const plain = await app.inject({
      method: "POST",
      url: "/notes/attachments",
      headers: { "x-development-user-id": firstUser.id },
      payload: {},
    });
    expect(plain.statusCode).toBe(400);

    const payload = multipartPayload(supportedFiles[0], "document");
    const wrongField = await app.inject({
      method: "POST",
      url: "/notes/attachments",
      headers: {
        "x-development-user-id": firstUser.id,
        "content-type": payload.contentType,
      },
      payload: payload.body,
    });
    expect(wrongField.statusCode).toBe(400);
  });

  it("removes stored content when metadata cannot be persisted", async () => {
    const storageKey = randomUUID();
    const remove = vi.fn().mockResolvedValue(undefined);
    const cleanupStorage: AttachmentStorage = {
      store: vi.fn().mockResolvedValue({
        storageKey,
        filename: "lecture.pdf",
        mediaType: "application/pdf",
        sizeBytes: 2_147_483_648,
      }),
      open: vi.fn(async () => Readable.from([])),
      remove,
    };
    const cleanupService = createNoteService(database.db, cleanupStorage);
    await expect(
      cleanupService.createAttachment(firstUser, {
        stream: Readable.from(supportedFiles[0].content),
        filename: supportedFiles[0].filename,
        declaredMediaType: supportedFiles[0].mediaType,
      }),
    ).rejects.toThrow();
    expect(remove).toHaveBeenCalledWith(storageKey);
  });
});
