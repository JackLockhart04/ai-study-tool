import { describe, expect, it } from "vitest";
import {
  attachmentTypeLabel,
  formatAttachmentSize,
  isBrowserViewableAttachment,
  validateAttachmentFile,
} from "../src/attachment-utils";

const policy = {
  maxSizeBytes: 10,
  mediaTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
} as const;

describe("attachment utilities", () => {
  it("validates supported files against the runtime size limit", () => {
    expect(
      validateAttachmentFile(
        new File(["pdf"], "lecture.pdf", { type: "application/pdf" }),
        policy,
      ),
    ).toBeUndefined();
    expect(
      validateAttachmentFile(
        new File(["too large for the policy"], "lecture.pdf", {
          type: "application/pdf",
        }),
        policy,
      ),
    ).toContain("10 B limit");
  });

  it("rejects unsupported and mismatched file types", () => {
    expect(
      validateAttachmentFile(
        new File(["text"], "notes.txt", { type: "text/plain" }),
        policy,
      ),
    ).toBe("Choose a PDF, DOCX, or PPTX file.");
    expect(
      validateAttachmentFile(
        new File(["pdf"], "lecture.docx", { type: "application/pdf" }),
        policy,
      ),
    ).toContain("does not match");
  });

  it("formats metadata and identifies browser-viewable PDFs", () => {
    expect(formatAttachmentSize(512)).toBe("512 B");
    expect(formatAttachmentSize(1536)).toBe("1.5 KB");
    expect(formatAttachmentSize(2 * 1024 * 1024)).toBe("2.0 MB");
    expect(attachmentTypeLabel("application/pdf")).toBe("PDF");
    expect(
      isBrowserViewableAttachment({
        id: "00000000-0000-4000-8000-000000000001",
        type: "attachment",
        title: "lecture.pdf",
        filename: "lecture.pdf",
        mediaType: "application/pdf",
        sizeBytes: 512,
        createdAt: "2026-12-13T12:00:00.000Z",
        updatedAt: "2026-12-13T12:00:00.000Z",
        collectionIds: ["00000000-0000-4000-8000-000000000002"],
      }),
    ).toBe(true);
  });
});
