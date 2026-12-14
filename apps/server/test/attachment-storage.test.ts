import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import {
  type AttachmentStorageError,
  createLocalAttachmentStorage,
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
  await Promise.all(
    createdDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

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
