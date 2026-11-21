"use client";

import { forwardRef } from "react";
import { useCopy } from "@/lib/i18n/client";
import type { FieldError } from "@/lib/rules/types";
import { FIELD_IDS } from "./form-model";

interface Props {
  errors: FieldError[];
}

/** Error summary shown above the form after a failed submit. Receives focus. */
export const ErrorSummary = forwardRef<HTMLDivElement, Props>(function ErrorSummary({ errors }, ref) {
  const { fieldErrorMessage, fieldLabels, form } = useCopy();
  return (
    <div className="error-summary" ref={ref} tabIndex={-1} role="alert" aria-labelledby="error-summary-title">
      <h2 className="error-summary-title" id="error-summary-title">
        {form.errorSummaryTitle}
      </h2>
      <ul className="error-summary-list">
        {errors.map((e) => (
          <li key={`${e.field}-${e.code}`}>
            <a
              href={`#${FIELD_IDS[e.field]}`}
              onClick={(event) => {
                event.preventDefault();
                const el = document.getElementById(FIELD_IDS[e.field]);
                el?.scrollIntoView({ block: "center" });
                el?.focus();
              }}
            >
              {fieldLabels[e.field]}: {fieldErrorMessage(e.field, e.code)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
});
