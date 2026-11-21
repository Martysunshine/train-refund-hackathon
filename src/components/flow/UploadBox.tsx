"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { useCopy } from "@/lib/i18n/client";
import { ACCEPTED_TICKET_TYPES } from "@/lib/ticket/file";

interface Props {
  onFile: (file: File) => void;
}

const isTicketFile = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf";

function ticketFileFrom(files: FileList | null | undefined, items?: DataTransferItemList | null): File | null {
  for (const f of Array.from(files ?? [])) if (isTicketFile(f)) return f;
  for (const item of Array.from(items ?? [])) {
    const f = item.kind === "file" ? item.getAsFile() : null;
    if (f && isTicketFile(f)) return f;
  }
  return null;
}

/**
 * The upload box: drop a file, click to choose one, or paste a screenshot (Strg+V / ⌘V).
 * On a phone the file picker offers the camera and the gallery. It sits above the by-hand form,
 * so the visitor chooses between the two without any gate.
 */
export function UploadBox({ onFile }: Props) {
  const { start: copy } = useCopy();
  const id = useId();
  const [over, setOver] = useState(false);

  // Pasting a screenshot works anywhere on the page. Text pastes carry no file and are left alone.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const file = ticketFileFrom(e.clipboardData?.files, e.clipboardData?.items);
      if (!file) return;
      e.preventDefault();
      onFile(file);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [onFile]);

  return (
    <div className="upload" data-testid="upload">
      <p className="start-intro">{copy.intro}</p>
      <label
        className={`dropzone${over ? " dropzone--over" : ""}`}
        htmlFor={id}
        data-testid="dropzone"
        onDragEnter={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const file = ticketFileFrom(e.dataTransfer.files, e.dataTransfer.items);
          if (file) onFile(file);
        }}
      >
        <input
          id={id}
          className="visually-hidden"
          type="file"
          accept={[...ACCEPTED_TICKET_TYPES, "image/*"].join(",")}
          data-testid="photo-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onFile(file);
          }}
        />
        <span className="dropzone-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
          </svg>
        </span>
        <span className="dropzone-body">
          <span className="dropzone-title">
            {copy.dropTitle}
            <span className="start-badge">{copy.photoBadge}</span>
          </span>
          <span className="dropzone-text">{over ? copy.dropOver : copy.dropText}</span>
          <span className="dropzone-sub">{copy.dropSub}</span>
        </span>
      </label>
      <p className="start-privacy">
        {copy.privacyNote}{" "}
        {/* No prefetch: the page must not make any request of its own while the visitor fills in the form. */}
        <Link href="/datenschutz" prefetch={false} className="text-link">
          {copy.privacyLink}
        </Link>
      </p>
      <p className="or-divider" aria-hidden="false">
        <span>{copy.manualDivider}</span>
      </p>
    </div>
  );
}
