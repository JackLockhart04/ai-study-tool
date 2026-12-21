import type {
  AttachmentNote,
  AttachmentUploadPolicy,
} from "@ai-study-tool/shared";

const attachmentTypes: Record<
  AttachmentNote["mediaType"],
  { extension: string; label: string }
> = {
  "application/pdf": { extension: ".pdf", label: "PDF" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extension: ".docx",
    label: "Word",
  },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    extension: ".pptx",
    label: "PowerPoint",
  },
};

export const attachmentAccept = Object.values(attachmentTypes)
  .map(({ extension }) => extension)
  .join(",");

export function attachmentTypeLabel(
  mediaType: AttachmentNote["mediaType"],
): string {
  return attachmentTypes[mediaType].label;
}

export function formatAttachmentSize(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }

  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateAttachmentFile(
  file: File,
  policy: AttachmentUploadPolicy,
): string | undefined {
  const matchingType = policy.mediaTypes.find(
    (mediaType) => mediaType === file.type,
  );

  if (!matchingType) {
    return "Choose a PDF, DOCX, or PPTX file.";
  }

  if (
    !file.name.toLowerCase().endsWith(attachmentTypes[matchingType].extension)
  ) {
    return "The filename extension does not match the selected file type.";
  }

  if (file.size === 0) {
    return "The selected file is empty.";
  }

  if (file.size > policy.maxSizeBytes) {
    return `The selected file exceeds the ${formatAttachmentSize(policy.maxSizeBytes)} limit.`;
  }

  return undefined;
}

export function isBrowserViewableAttachment(
  attachment: AttachmentNote,
): boolean {
  return attachment.mediaType === "application/pdf";
}
