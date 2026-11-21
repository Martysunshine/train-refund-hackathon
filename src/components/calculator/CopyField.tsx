"use client";

import { useState } from "react";
import { useCopy } from "@/lib/i18n/client";

interface Props {
  id: string;
  label: string;
  value: string;
}

/** Read-only value with a copy button, for passengers without a mail client. */
export function CopyField({ id, label, value }: Props) {
  const { euForm: copy } = useCopy();
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("failed");
      const input = document.getElementById(id) as HTMLInputElement | null;
      input?.select();
    }
  }

  return (
    <div className="copy-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="copy-field-row">
        <input id={id} className="field-control" readOnly value={value} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn btn-small" onClick={copyValue}>
          {status === "copied" ? copy.copied : copy.copy}
          <span className="visually-hidden">: {label}</span>
        </button>
      </div>
      <p className="copy-field-status" role="status">
        {status === "failed" ? copy.copyFailed : ""}
      </p>
    </div>
  );
}
