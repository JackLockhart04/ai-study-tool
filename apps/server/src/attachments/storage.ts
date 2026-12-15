import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, rename, rm } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { type Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  type AttachmentNote,
  attachmentMediaTypes,
} from "@ai-study-tool/shared";
import { fileTypeFromFile } from "file-type";

type AttachmentMediaType = AttachmentNote["mediaType"];

const extensionsByMediaType: Record<AttachmentMediaType, string> = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    ".pptx",
};

export type AttachmentStorageErrorCode =
  "invalid_filename" | "unsupported_file" | "file_too_large";

export class AttachmentStorageError extends Error {
  constructor(
    readonly code: AttachmentStorageErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AttachmentStorageError";
  }
}

export interface StoreAttachmentInput {
  stream: Readable;
  filename: string;
  declaredMediaType: string;
}

export interface StoredAttachment {
  storageKey: string;
  filename: string;
  mediaType: AttachmentMediaType;
  sizeBytes: number;
}

export interface AttachmentStorage {
  store(input: StoreAttachmentInput): Promise<StoredAttachment>;
  open(storageKey: string): Promise<Readable>;
  remove(storageKey: string): Promise<void>;
}

function normalizeFilename(filename: string): string {
  const normalized = basename(filename.replaceAll("\\", "/")).trim();

  if (!normalized || normalized.length > 255) {
    throw new AttachmentStorageError(
      "invalid_filename",
      "Attachment filename must be between 1 and 255 characters",
    );
  }

  return normalized;
}

function isAttachmentMediaType(value: string): value is AttachmentMediaType {
  return attachmentMediaTypes.some((mediaType) => mediaType === value);
}

export function createLocalAttachmentStorage(
  rootPath: string,
  maximumSizeBytes: number,
): AttachmentStorage {
  return {
    async store(input) {
      const filename = normalizeFilename(input.filename);
      const storageKey = randomUUID();
      const temporaryPath = join(rootPath, `${storageKey}.upload`);
      const finalPath = join(rootPath, storageKey);
      let sizeBytes = 0;

      await mkdir(rootPath, { recursive: true });

      const sizeLimiter = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          sizeBytes += chunk.length;

          if (sizeBytes > maximumSizeBytes) {
            callback(
              new AttachmentStorageError(
                "file_too_large",
                `Attachment exceeds the ${maximumSizeBytes} byte limit`,
              ),
            );
            return;
          }

          callback(null, chunk);
        },
      });

      try {
        await pipeline(
          input.stream,
          sizeLimiter,
          createWriteStream(temporaryPath, { flags: "wx" }),
        );

        const detectedType = await fileTypeFromFile(temporaryPath);

        if (
          !detectedType ||
          !isAttachmentMediaType(detectedType.mime) ||
          detectedType.mime !== input.declaredMediaType ||
          extname(filename).toLowerCase() !==
            extensionsByMediaType[detectedType.mime]
        ) {
          throw new AttachmentStorageError(
            "unsupported_file",
            "Attachment type is unsupported or does not match its contents",
          );
        }

        await rename(temporaryPath, finalPath);

        return {
          storageKey,
          filename,
          mediaType: detectedType.mime,
          sizeBytes,
        };
      } catch (error) {
        await Promise.all([
          rm(temporaryPath, { force: true }),
          rm(finalPath, { force: true }),
        ]);
        throw error;
      }
    },

    async open(storageKey) {
      const path = join(rootPath, storageKey);
      await access(path);
      return createReadStream(path);
    },

    async remove(storageKey) {
      await rm(join(rootPath, storageKey), { force: true });
    },
  };
}
