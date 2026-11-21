"use client";

import Link from "next/link";
import { useRef } from "react";
import { useCopy } from "@/lib/i18n/client";
import { ACCEPTED_TICKET_TYPES } from "@/lib/ticket/file";

interface Props {
  /** Ticket photos can be read (an Anthropic key is configured). */
  photoReading: boolean;
  onPhoto: (file: File) => void;
  onManual: () => void;
}

/**
 * First screen: two ways in, no questions asked first. The photo button is the main one: it
 * opens the camera, gallery or file picker straight away. The email address is only asked for
 * at the end, when the passenger wants the claim sent to them.
 */
export function StartCard({ photoReading, onPhoto, onManual }: Props) {
  const { start: copy } = useCopy();
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <div className="start" data-testid="start">
      <p className="start-intro">{copy.intro}</p>

      <div className={`start-actions${photoReading ? "" : " start-actions--single"}`}>
        {photoReading ? (
          <div className="start-action start-action--photo">
            <button
              type="button"
              className="btn btn-primary btn-large start-photo"
              data-testid="photo-button"
              onClick={() => fileInput.current?.click()}
            >
              <span className="start-photo-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              </span>
              <span className="start-photo-text">
                {copy.photoButton}
                <span className="start-badge">{copy.photoBadge}</span>
              </span>
            </button>
            <p className="start-hint">{copy.photoHint}</p>
            <input
              ref={fileInput}
              className="visually-hidden"
              type="file"
              accept={[...ACCEPTED_TICKET_TYPES, "image/*"].join(",")}
              tabIndex={-1}
              aria-hidden="true"
              data-testid="photo-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onPhoto(file);
              }}
            />
          </div>
        ) : null}
        <div className="start-action">
          <button
            type="button"
            className={`btn ${photoReading ? "btn-secondary" : "btn-primary"} btn-large start-manual`}
            data-testid="manual-button"
            onClick={onManual}
          >
            {copy.manualButton}
          </button>
          <p className="start-hint">{copy.manualHint}</p>
        </div>
      </div>

      <p className="start-privacy">
        {copy.privacyNote}{" "}
        <Link href="/datenschutz" className="text-link">
          {copy.privacyLink}
        </Link>
      </p>
    </div>
  );
}
