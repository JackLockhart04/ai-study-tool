import { randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  createNoteResponseSchema,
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
  file: {
    filename: string;
    mediaType: string;
    content: Buffer;
  },
  fieldname = "file",
) {
  const boundary = `attachment-${randomUUID()}`;
  const opening = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fieldname}"; filename="${file.filename}"\r\nContent-Type: ${file.mediaType}\r\n\r\n`,
  );
  const closing = Buffer.from(`\r\n--${boundary}--\r\n`);

  return {
    body: Buffer.concat([opening, file.content, closing]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

describe.skipIf(!databaseUrl)("attachment API integration", () => {
  const database = createDatabase(testDatabaseUrl);
  const storagePath = join(tmpdir(), `ai-study-attachments-${randomUUID()}`);
  const attachmentStorage = createLocalAttachmentStorage(storagePath, 1024);
  const createdNoteIds: string[] = [];
  const app = buildApp(
    {
      currentUserContext: {
        nodeEnv: "test",
        findUserById: async (id) => {
          const [user] = await database.db
            .select({ id: users.id, displayName: users.displayName })
            .from(users)
            .where(eq(users.id, id))
            .limit(1);

          return user;
        },
      },
      noteService: createNoteService(database.db, attachmentStorage),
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
    if (createdNoteIds.length > 0) {
      await database.db.delete(notes).where(inArray(notes.id, createdNoteIds));
      createdNoteIds.length = 0;
    }

    await rm(storagePath, { recursive: true, force: true });
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  async function createNoteFor(userId: string) {
    const response = await app.inject({
      method: "POST",
      url: "/notes",
      headers: { "x-development-user-id": userId },
      payload: { title: "Course material", content: "" },
    });
    const note = createNoteResponseSchema.parse(response.json());
    createdNoteIds.push(note.id);
    return note;
  }

  async function upload(
    userId: string,
    noteId: string,
    file = supportedFiles[0],
  ) {
    const payload = multipartPayload(file);

    return app.inject({
      method: "POST",
      url: `/notes/${noteId}/attachments`,
      headers: {
        "x-development-user-id": userId,
        "content-type": payload.contentType,
      },
      payload: payload.body,
    });
  }

  it.each(supportedFiles)(
    "uploads, lists, and downloads $filename",
    async (file) => {
      const note = await createNoteFor(firstUser.id);
      const uploadResponse = await upload(firstUser.id, note.id, file);

      expect(uploadResponse.statusCode).toBe(201);
      const attachment = uploadAttachmentResponseSchema.parse(
        uploadResponse.json(),
      );
      expect(attachment).toMatchObject({
        noteId: note.id,
        filename: file.filename,
        mediaType: file.mediaType,
        sizeBytes: file.content.length,
      });

      const listResponse = await app.inject({
        method: "GET",
        url: "/notes",
        headers: { "x-development-user-id": firstUser.id },
      });
      const listed = listNotesResponseSchema.parse(listResponse.json());
      expect(listed.notes[0]?.attachments).toContainEqual(attachment);

      const downloadResponse = await app.inject({
        method: "GET",
        url: `/notes/${note.id}/attachments/${attachment.id}`,
        headers: { "x-development-user-id": firstUser.id },
      });
      expect(downloadResponse.statusCode).toBe(200);
      expect(downloadResponse.headers["content-type"]).toBe(file.mediaType);
      expect(downloadResponse.headers["content-disposition"]).toContain(
        encodeURIComponent(file.filename),
      );
      expect(downloadResponse.rawPayload).toEqual(file.content);
    },
  );

  it("prevents another user from uploading to or downloading from a note", async () => {
    const note = await createNoteFor(firstUser.id);

    const unauthorizedUpload = await upload(secondUser.id, note.id);
    expect(unauthorizedUpload.statusCode).toBe(404);

    const uploadResponse = await upload(firstUser.id, note.id);
    const attachment = uploadAttachmentResponseSchema.parse(
      uploadResponse.json(),
    );
    const secondUsersListResponse = await app.inject({
      method: "GET",
      url: "/notes",
      headers: { "x-development-user-id": secondUser.id },
    });
    const secondUsersNotes = listNotesResponseSchema.parse(
      secondUsersListResponse.json(),
    );
    expect(
      secondUsersNotes.notes.flatMap((listedNote) => listedNote.attachments),
    ).not.toContainEqual(attachment);

    const unauthorizedDownload = await app.inject({
      method: "GET",
      url: `/notes/${note.id}/attachments/${attachment.id}`,
      headers: { "x-development-user-id": secondUser.id },
    });
    expect(unauthorizedDownload.statusCode).toBe(404);
  });

  it("rejects unsupported files without retaining partial contents", async () => {
    const note = await createNoteFor(firstUser.id);
    const response = await upload(firstUser.id, note.id, {
      filename: "notes.txt",
      mediaType: "text/plain",
      content: Buffer.from("plain text"),
    });

    expect(response.statusCode).toBe(415);
    await expect(readdir(storagePath)).resolves.toEqual([]);
  });

  it("rejects oversized files without retaining partial contents", async () => {
    const note = await createNoteFor(firstUser.id);
    const response = await upload(firstUser.id, note.id, {
      filename: "large.pdf",
      mediaType: "application/pdf",
      content: Buffer.concat([
        Buffer.from("%PDF-1.4\n"),
        Buffer.alloc(2048, "a"),
      ]),
    });

    expect(response.statusCode).toBe(413);
    await expect(readdir(storagePath)).resolves.toEqual([]);
  });

  it("rejects malformed attachment requests", async () => {
    const note = await createNoteFor(firstUser.id);
    const notMultipart = await app.inject({
      method: "POST",
      url: `/notes/${note.id}/attachments`,
      headers: { "x-development-user-id": firstUser.id },
      payload: {},
    });
    expect(notMultipart.statusCode).toBe(400);

    const wrongFieldPayload = multipartPayload(supportedFiles[0], "document");
    const wrongField = await app.inject({
      method: "POST",
      url: `/notes/${note.id}/attachments`,
      headers: {
        "x-development-user-id": firstUser.id,
        "content-type": wrongFieldPayload.contentType,
      },
      payload: wrongFieldPayload.body,
    });
    expect(wrongField.statusCode).toBe(400);

    const invalidIdPayload = multipartPayload(supportedFiles[0]);
    const invalidNoteId = await app.inject({
      method: "POST",
      url: "/notes/not-a-uuid/attachments",
      headers: {
        "x-development-user-id": firstUser.id,
        "content-type": invalidIdPayload.contentType,
      },
      payload: invalidIdPayload.body,
    });
    expect(invalidNoteId.statusCode).toBe(400);
  });

  it("rejects invalid and mismatched download identifiers", async () => {
    const firstNote = await createNoteFor(firstUser.id);
    const secondNote = await createNoteFor(firstUser.id);
    const uploadResponse = await upload(firstUser.id, firstNote.id);
    const attachment = uploadAttachmentResponseSchema.parse(
      uploadResponse.json(),
    );

    const invalidIdentifier = await app.inject({
      method: "GET",
      url: `/notes/${firstNote.id}/attachments/not-a-uuid`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(invalidIdentifier.statusCode).toBe(400);

    const mismatchedNote = await app.inject({
      method: "GET",
      url: `/notes/${secondNote.id}/attachments/${attachment.id}`,
      headers: { "x-development-user-id": firstUser.id },
    });
    expect(mismatchedNote.statusCode).toBe(404);
  });

  it("removes stored content when attachment metadata cannot be persisted", async () => {
    const note = await createNoteFor(firstUser.id);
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
      cleanupService.uploadAttachment(firstUser, note.id, {
        stream: Readable.from(supportedFiles[0].content),
        filename: supportedFiles[0].filename,
        declaredMediaType: supportedFiles[0].mediaType,
      }),
    ).rejects.toThrow();
    expect(remove).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledWith(storageKey);
  });
});
