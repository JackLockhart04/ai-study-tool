import type { Attachment, AttachmentUploadPolicy } from "@ai-study-tool/shared";
import { useState } from "react";
import { ApiError, getAttachmentBlob, uploadAttachment } from "./api";
import {
  attachmentAccept,
  attachmentTypeLabel,
  formatAttachmentSize,
  isPreviewableAttachment,
  validateAttachmentFile,
} from "./attachment-utils";

interface NoteAttachmentsProps {
  noteId: string;
  attachments: Attachment[];
  policy: AttachmentUploadPolicy | undefined;
  onUploaded: (attachment: Attachment) => void;
}

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; filename: string; progress: number }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

type AttachmentAction = {
  attachmentId: string;
  kind: "preview" | "download";
};

function uploadErrorMessage(
  error: unknown,
  policy: AttachmentUploadPolicy,
): string {
  if (error instanceof ApiError) {
    if (error.status === 413) {
      return `The file exceeds the ${formatAttachmentSize(policy.maxSizeBytes)} limit.`;
    }

    if (error.status === 415) {
      return "The backend could not verify this file as a supported PDF, DOCX, or PPTX.";
    }

    if (error.status === 404) {
      return "This note is no longer available. Reload the page and try again.";
    }

    if (error.status === 0) {
      return "The upload could not reach the backend. Try again.";
    }
  }

  return "The file could not be uploaded. Try again.";
}

function transferErrorMessage(kind: AttachmentAction["kind"]): string {
  return kind === "preview"
    ? "The preview could not be opened. Try downloading the file instead."
    : "The file could not be downloaded. Try again.";
}

export function NoteAttachments({
  noteId,
  attachments,
  policy,
  onUploaded,
}: NoteAttachmentsProps) {
  const [uploadState, setUploadState] = useState<UploadState>({
    status: "idle",
  });
  const [activeAction, setActiveAction] = useState<AttachmentAction>();
  const [transferError, setTransferError] = useState("");
  const inputId = `note-${noteId}-attachment`;

  async function handleFile(file: File) {
    if (!policy) {
      return;
    }

    const validationError = validateAttachmentFile(file, policy);

    if (validationError) {
      setUploadState({ status: "error", message: validationError });
      return;
    }

    setUploadState({
      status: "uploading",
      filename: file.name,
      progress: 0,
    });

    try {
      const attachment = await uploadAttachment(noteId, file, (progress) => {
        setUploadState({
          status: "uploading",
          filename: file.name,
          progress,
        });
      });
      onUploaded(attachment);
      setUploadState({
        status: "success",
        message: `${attachment.filename} uploaded.`,
      });
    } catch (error) {
      setUploadState({
        status: "error",
        message: uploadErrorMessage(error, policy),
      });
    }
  }

  async function handleAttachmentAction(
    attachment: Attachment,
    kind: AttachmentAction["kind"],
  ) {
    setTransferError("");
    const previewWindow =
      kind === "preview" ? window.open("about:blank", "_blank") : null;

    if (kind === "preview" && !previewWindow) {
      setTransferError("Allow pop-ups to preview this PDF, or download it.");
      return;
    }

    if (previewWindow) {
      previewWindow.opener = null;
    }

    setActiveAction({ attachmentId: attachment.id, kind });

    try {
      const blob = await getAttachmentBlob(noteId, attachment.id);
      const objectUrl = URL.createObjectURL(blob);

      if (previewWindow) {
        previewWindow.location.href = objectUrl;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = attachment.filename;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      previewWindow?.close();
      setTransferError(transferErrorMessage(kind));
    } finally {
      setActiveAction(undefined);
    }
  }

  const isUploading = uploadState.status === "uploading";

  return (
    <div className="mt-5 border-t border-slate-800 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-slate-200">Study files</h4>
        <div>
          <input
            id={inputId}
            className="sr-only"
            type="file"
            accept={attachmentAccept}
            disabled={!policy || isUploading}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";

              if (file) {
                void handleFile(file);
              }
            }}
          />
          <label
            className={`inline-flex rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              policy && !isUploading
                ? "cursor-pointer border-sky-700 text-sky-300 hover:border-sky-500 hover:text-sky-200"
                : "cursor-not-allowed border-slate-700 text-slate-600"
            }`}
            htmlFor={inputId}
            aria-disabled={!policy || isUploading}
          >
            {isUploading ? "Uploading…" : "Add file"}
          </label>
        </div>
      </div>

      {attachments.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No files attached.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {attachments.map((attachment) => {
            const currentAction =
              activeAction?.attachmentId === attachment.id
                ? activeAction.kind
                : undefined;

            return (
              <li
                key={attachment.id}
                className="flex flex-col gap-3 rounded-lg bg-slate-950/70 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-200">
                    {attachment.filename}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {attachmentTypeLabel(attachment.mediaType)} ·{" "}
                    {formatAttachmentSize(attachment.sizeBytes)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3 text-xs font-semibold">
                  {isPreviewableAttachment(attachment) ? (
                    <button
                      className="text-sky-400 hover:text-sky-300 disabled:text-slate-600"
                      type="button"
                      disabled={Boolean(activeAction)}
                      onClick={() =>
                        void handleAttachmentAction(attachment, "preview")
                      }
                    >
                      {currentAction === "preview" ? "Opening…" : "Preview"}
                    </button>
                  ) : null}
                  <button
                    className="text-sky-400 hover:text-sky-300 disabled:text-slate-600"
                    type="button"
                    disabled={Boolean(activeAction)}
                    onClick={() =>
                      void handleAttachmentAction(attachment, "download")
                    }
                  >
                    {currentAction === "download" ? "Downloading…" : "Download"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {uploadState.status === "uploading" ? (
        <div className="mt-3" aria-live="polite">
          <div className="flex justify-between gap-3 text-xs text-slate-400">
            <span className="truncate">Uploading {uploadState.filename}</span>
            <span>{uploadState.progress}%</span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800"
            role="progressbar"
            aria-label={`Uploading ${uploadState.filename}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={uploadState.progress}
          >
            <div
              className="h-full rounded-full bg-sky-400 transition-[width]"
              style={{ width: `${uploadState.progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {uploadState.status === "success" ? (
        <p className="mt-3 text-xs text-emerald-300" role="status">
          {uploadState.message}
        </p>
      ) : null}

      {uploadState.status === "error" ? (
        <p className="mt-3 text-xs text-rose-300" role="alert">
          {uploadState.message}
        </p>
      ) : null}

      {transferError ? (
        <p className="mt-3 text-xs text-rose-300" role="alert">
          {transferError}
        </p>
      ) : null}
    </div>
  );
}
