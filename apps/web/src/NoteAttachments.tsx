import type {
  AttachmentNote,
  AttachmentUploadPolicy,
} from "@ai-study-tool/shared";
import { useState } from "react";
import { ApiError, getAttachmentBlob, uploadAttachment } from "./api";
import {
  attachmentAccept,
  attachmentTypeLabel,
  formatAttachmentSize,
  isPreviewableAttachment,
  validateAttachmentFile,
} from "./attachment-utils";

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; filename: string; progress: number }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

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
    if (error.status === 0) return "The upload could not reach the backend.";
  }
  return "The file could not be uploaded. Try again.";
}

export function AttachmentUpload({
  policy,
  onUploaded,
}: {
  policy: AttachmentUploadPolicy | undefined;
  onUploaded: (note: AttachmentNote) => void | Promise<void>;
}) {
  const [state, setState] = useState<UploadState>({ status: "idle" });
  const isUploading = state.status === "uploading";

  async function handleFile(file: File) {
    if (!policy) return;
    const validationError = validateAttachmentFile(file, policy);
    if (validationError) {
      setState({ status: "error", message: validationError });
      return;
    }
    setState({ status: "uploading", filename: file.name, progress: 0 });
    try {
      const note = await uploadAttachment(file, (progress) =>
        setState({ status: "uploading", filename: file.name, progress }),
      );
      await onUploaded(note);
      setState({ status: "success", message: `${note.filename} uploaded.` });
    } catch (error) {
      setState({ status: "error", message: uploadErrorMessage(error, policy) });
    }
  }

  return (
    <div className="mt-6 border-t border-slate-800 pt-5">
      <label
        className={`flex justify-center rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
          policy && !isUploading
            ? "cursor-pointer border-sky-700 text-sky-300 hover:border-sky-500"
            : "cursor-not-allowed border-slate-700 text-slate-600"
        }`}
      >
        {isUploading ? "Uploading…" : "Upload study file"}
        <input
          className="sr-only"
          type="file"
          accept={attachmentAccept}
          disabled={!policy || isUploading}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void handleFile(file);
          }}
        />
      </label>
      {state.status === "uploading" ? (
        <p className="mt-3 text-xs text-slate-400" role="status">
          Uploading {state.filename}: {state.progress}%
        </p>
      ) : null}
      {state.status === "success" ? (
        <p className="mt-3 text-xs text-emerald-300" role="status">
          {state.message}
        </p>
      ) : null}
      {state.status === "error" ? (
        <p className="mt-3 text-xs text-rose-300" role="alert">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

export function AttachmentActions({ note }: { note: AttachmentNote }) {
  const [active, setActive] = useState<"preview" | "download">();
  const [error, setError] = useState("");

  async function transfer(kind: "preview" | "download") {
    setError("");
    const previewWindow =
      kind === "preview" ? window.open("about:blank", "_blank") : null;
    if (kind === "preview" && !previewWindow) {
      setError("Allow pop-ups to preview this PDF, or download it.");
      return;
    }
    if (previewWindow) previewWindow.opener = null;
    setActive(kind);
    try {
      const blob = await getAttachmentBlob(note.id);
      const objectUrl = URL.createObjectURL(blob);
      if (previewWindow) {
        previewWindow.location.href = objectUrl;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = note.filename;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      previewWindow?.close();
      setError("The file could not be opened. Try again.");
    } finally {
      setActive(undefined);
    }
  }

  return (
    <div className="mt-4">
      <p className="text-sm text-slate-400">
        {attachmentTypeLabel(note.mediaType)} ·{" "}
        {formatAttachmentSize(note.sizeBytes)}
      </p>
      <div className="mt-3 flex gap-4 text-sm font-semibold">
        {isPreviewableAttachment(note) ? (
          <button
            className="text-sky-400 disabled:text-slate-600"
            type="button"
            disabled={Boolean(active)}
            onClick={() => void transfer("preview")}
          >
            {active === "preview" ? "Opening…" : "Preview"}
          </button>
        ) : null}
        <button
          className="text-sky-400 disabled:text-slate-600"
          type="button"
          disabled={Boolean(active)}
          onClick={() => void transfer("download")}
        >
          {active === "download" ? "Downloading…" : "Download"}
        </button>
      </div>
      {error ? <p className="mt-3 text-xs text-rose-300">{error}</p> : null}
    </div>
  );
}
