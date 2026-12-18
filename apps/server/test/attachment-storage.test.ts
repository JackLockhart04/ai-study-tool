import { access, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AttachmentStorageError,
  createLocalAttachmentStorage,
  createS3AttachmentStorage,
} from "../src/attachments/storage.js";

const createdDirectories: string[] = [];
const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");

async function createStorage(maximumSizeBytes = 1024) {
  const directory = await mkdtemp(join(tmpdir(), "ai-study-attachments-"));
  createdDirectories.push(directory);
  return {
    directory,
    storage: createLocalAttachmentStorage(directory, maximumSizeBytes),
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    createdDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

const s3Config = {
  endpoint: "https://example.storage.neon.tech",
  region: "us-east-1",
  accessKeyId: "access-key-id",
  secretAccessKey: "secret-access-key",
  bucket: "attachments",
};

async function createS3Storage(maximumSizeBytes = 1024) {
  const temporaryRoot = await mkdtemp(
    join(tmpdir(), "ai-study-s3-attachments-"),
  );
  createdDirectories.push(temporaryRoot);
  return {
    temporaryRoot,
    storage: createS3AttachmentStorage(
      s3Config,
      maximumSizeBytes,
      temporaryRoot,
    ),
  };
}

describe("local attachment storage", () => {
  it("stores a supported file under a generated storage key", async () => {
    const { directory, storage } = await createStorage();

    const stored = await storage.store({
      stream: Readable.from(pdf),
      filename: "lecture.pdf",
      declaredMediaType: "application/pdf",
    });

    expect(stored).toMatchObject({
      filename: "lecture.pdf",
      mediaType: "application/pdf",
      sizeBytes: pdf.length,
    });
    expect(await readdir(directory)).toEqual([stored.storageKey]);
  });

  it("rejects files larger than the configured limit and cleans them up", async () => {
    const { directory, storage } = await createStorage(8);

    await expect(
      storage.store({
        stream: Readable.from(pdf),
        filename: "lecture.pdf",
        declaredMediaType: "application/pdf",
      }),
    ).rejects.toMatchObject<AttachmentStorageError>({
      code: "file_too_large",
    });
    expect(await readdir(directory)).toEqual([]);
  });

  it("rejects mismatched file types and cleans them up", async () => {
    const { directory, storage } = await createStorage();

    await expect(
      storage.store({
        stream: Readable.from(pdf),
        filename: "lecture.docx",
        declaredMediaType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    ).rejects.toMatchObject<AttachmentStorageError>({
      code: "unsupported_file",
    });
    expect(await readdir(directory)).toEqual([]);
  });

  it.each(["", "   ", "a".repeat(256)])(
    "rejects the invalid filename %j",
    async (filename) => {
      const { directory, storage } = await createStorage();

      await expect(
        storage.store({
          stream: Readable.from(pdf),
          filename,
          declaredMediaType: "application/pdf",
        }),
      ).rejects.toMatchObject<AttachmentStorageError>({
        code: "invalid_filename",
      });
      expect(await readdir(directory)).toEqual([]);
    },
  );

  it("opens and removes stored content", async () => {
    const { directory, storage } = await createStorage();
    const stored = await storage.store({
      stream: Readable.from(pdf),
      filename: "lecture.pdf",
      declaredMediaType: "application/pdf",
    });
    const content = await storage.open(stored.storageKey);

    await expect(
      (async () => {
        const chunks: Buffer[] = [];
        for await (const chunk of content) {
          chunks.push(Buffer.from(chunk));
        }
        return Buffer.concat(chunks);
      })(),
    ).resolves.toEqual(pdf);

    await storage.remove(stored.storageKey);
    expect(await readdir(directory)).toEqual([]);
  });
});

describe("S3 attachment storage", () => {
  it("uploads validated content under a generated attachment key and removes temporary files", async () => {
    const { storage, temporaryRoot } = await createS3Storage();
    let uploadedPath: string | undefined;
    const send = vi
      .spyOn(S3Client.prototype, "send")
      .mockImplementation(async (command) => {
        expect(command).toBeInstanceOf(PutObjectCommand);
        const input = (command as PutObjectCommand).input;
        expect(input).toMatchObject({
          Bucket: "attachments",
          ContentType: "application/pdf",
          ContentLength: pdf.length,
        });
        expect(input.Key).toMatch(
          /^attachments\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        );
        const body = input.Body as Readable & { path: string };
        uploadedPath = body.path;
        for await (const _chunk of body) {
          // Consume the upload stream as the real S3 client does.
        }
        return {} as never;
      });

    const stored = await storage.store({
      stream: Readable.from(pdf),
      filename: "lecture.pdf",
      declaredMediaType: "application/pdf",
    });

    expect(stored).toMatchObject({
      filename: "lecture.pdf",
      mediaType: "application/pdf",
      sizeBytes: pdf.length,
    });
    expect(stored.storageKey).toMatch(/^attachments\//);
    expect(send).toHaveBeenCalledOnce();
    await expect(access(uploadedPath as string)).rejects.toThrow();
    await expect(readdir(temporaryRoot)).resolves.toEqual([]);
  });

  it("removes temporary files when an S3 upload fails", async () => {
    const { storage, temporaryRoot } = await createS3Storage();
    vi.spyOn(S3Client.prototype, "send").mockImplementation(async (command) => {
      const body = (command as PutObjectCommand).input.Body as Readable;
      for await (const _chunk of body) {
        // Consume the upload before simulating a remote failure.
      }
      throw new Error("S3 upload failed");
    });

    await expect(
      storage.store({
        stream: Readable.from(pdf),
        filename: "lecture.pdf",
        declaredMediaType: "application/pdf",
      }),
    ).rejects.toThrow("S3 upload failed");
    await expect(readdir(temporaryRoot)).resolves.toEqual([]);
  });

  it("rejects invalid content without uploading and removes temporary files", async () => {
    const { storage, temporaryRoot } = await createS3Storage();
    const send = vi.spyOn(S3Client.prototype, "send");

    await expect(
      storage.store({
        stream: Readable.from(pdf),
        filename: "lecture.docx",
        declaredMediaType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    ).rejects.toMatchObject<AttachmentStorageError>({
      code: "unsupported_file",
    });
    expect(send).not.toHaveBeenCalled();
    await expect(readdir(temporaryRoot)).resolves.toEqual([]);
  });

  it("opens and removes objects through the configured private bucket", async () => {
    const { storage } = await createS3Storage();
    const send = vi
      .spyOn(S3Client.prototype, "send")
      .mockImplementation(async (command) => {
        if (command instanceof GetObjectCommand) {
          return { Body: Readable.from(pdf) } as never;
        }
        expect(command).toBeInstanceOf(DeleteObjectCommand);
        return {} as never;
      });

    const content = await storage.open("attachments/object-id");
    const chunks: Buffer[] = [];
    for await (const chunk of content) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks)).toEqual(pdf);

    await storage.remove("attachments/object-id");
    expect(send).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        input: { Bucket: "attachments", Key: "attachments/object-id" },
      }),
    );
    expect(send).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        input: { Bucket: "attachments", Key: "attachments/object-id" },
      }),
    );
  });
});
