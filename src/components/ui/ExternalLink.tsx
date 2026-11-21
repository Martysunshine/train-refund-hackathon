"use client";

import type { ReactNode } from "react";
import { useCopy } from "@/lib/i18n/client";

interface Props {
  href: string;
  children: ReactNode;
  className?: string;
  onOpen?: () => void;
}

/** Clearly labelled outbound link to an official site. Opens in a new tab without a referrer. */
export function ExternalLink({ href, children, className, onOpen }: Props) {
  const { newTab } = useCopy();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      className={className}
      onClick={onOpen}
      onAuxClick={onOpen}
    >
      {children}
      <svg className="external-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <path
          d="M6 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V10M9 2h5v5M14 2 7 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="visually-hidden"> {newTab}</span>
    </a>
  );
}
