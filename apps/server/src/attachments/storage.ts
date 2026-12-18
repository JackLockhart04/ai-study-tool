import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  type AttachmentNote,
  attachmentMediaTypes,
} from "@ai-study-tool/shared";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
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

export interface S3AttachmentStorageConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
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

async function writeValidatedAttachment(
  input: StoreAttachmentInput,
  maximumSizeBytes: number,
  path: string,
): Promise<Omit<StoredAttachment, "storageKey">> {
  const filename = normalizeFilename(input.filename);
  let sizeBytes = 0;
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

  await pipeline(
    input.stream,
    sizeLimiter,
    createWriteStream(path, { flags: "wx" }),
  );

  const detectedType = await fileTypeFromFile(path);

  if (
    !detectedType ||
    !isAttachmentMediaType(detectedType.mime) ||
    detectedType.mime !== input.declaredMediaType ||
    extname(filename).toLowerCase() !== extensionsByMediaType[detectedType.mime]
  ) {
    throw new AttachmentStorageError(
      "unsupported_file",
      "Attachment type is unsupported or does not match its contents",
    );
  }

  return {
    filename,
    mediaType: detectedType.mime,
    sizeBytes,
  };
}

export function createLocalAttachmentStorage(
  rootPath: string,
  maximumSizeBytes: number,
): AttachmentStorage {
  return {
    async store(input) {
      const storageKey = randomUUID();
      const temporaryPath = join(rootPath, `${storageKey}.upload`);
      const finalPath = join(rootPath, storageKey);

      await mkdir(rootPath, { recursive: true });

      try {
        const stored = await writeValidatedAttachment(
          input,
          maximumSizeBytes,
          temporaryPath,
        );

        await rename(temporaryPath, finalPath);

        return {
          storageKey,
          ...stored,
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

export function createS3AttachmentStorage(
  config: S3AttachmentStorageConfig,
  maximumSizeBytes: number,
  temporaryRootPath = tmpdir(),
): AttachmentStorage {
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return {
    async store(input) {
      normalizeFilename(input.filename);
      const storageKey = `attachments/${randomUUID()}`;
      const temporaryDirectory = await mkdtemp(
        join(temporaryRootPath, "ai-study-attachment-"),
      );
      const temporaryPath = join(temporaryDirectory, "upload");

      try {
        const stored = await writeValidatedAttachment(
          input,
          maximumSizeBytes,
          temporaryPath,
        );

        await client.send(
          new PutObjectCommand({
            Bucket: config.bucket,
            Key: storageKey,
            Body: createReadStream(temporaryPath),
            ContentType: stored.mediaType,
            ContentLength: stored.sizeBytes,
          }),
        );

        return { storageKey, ...stored };
      } finally {
        await rm(temporaryDirectory, { recursive: true, force: true });
      }
    },

    async open(storageKey) {
      const result = await client.send(
        new GetObjectCommand({ Bucket: config.bucket, Key: storageKey }),
      );

      if (!result.Body || !(result.Body instanceof Readable)) {
        throw new Error("Attachment object did not contain a readable body");
      }

      return result.Body;
    },

    async remove(storageKey) {
      await client.send(
        new DeleteObjectCommand({ Bucket: config.bucket, Key: storageKey }),
      );
    },
  };
}
