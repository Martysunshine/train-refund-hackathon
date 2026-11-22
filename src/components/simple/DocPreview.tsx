"use client";

import { useCopy } from "@/lib/i18n/client";

interface Props {
  amountCents: number;
  fareCents: number;
  journeyDate: string;
  route: string;
}

/**
 * A picture of the claim, not the claim: the passenger gets the full text only by email,
 * so the preview cannot be selected or copied, and screen readers hear one label.
 */
export function DocPreview({ amountCents, fareCents, journeyDate, route }: Props) {
  const t = useCopy();
  const copy = t.simple.result;
  const stamp = t.fmt.money(amountCents).replace(/[,.]00(?=\D|$)/, "");

  return (
    <div className="sf-doc" role="img" aria-label={copy.docLabel} onCopy={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
      <div className="sf-doc-paper" aria-hidden="true">
        <p className="sf-doc-kicker">{copy.docKicker}</p>
        <p className="sf-doc-title">{copy.docTitle}</p>
        <p className="sf-doc-text">{copy.docGreeting}</p>
        <p className="sf-doc-text">{copy.docBody}</p>
        <p className="sf-doc-text">
          {copy.docDate}: {t.fmt.date(journeyDate)}
          {route ? (
            <>
              <br />
              {copy.docRoute}: {route}
            </>
          ) : null}
          <br />
          {copy.docFare}: {t.fmt.money(fareCents)}
        </p>
        <span className="sf-doc-rule" />
        <p className="sf-doc-total">
          <span>{copy.docClaimed}</span>
          <span>{t.fmt.money(amountCents)}</span>
        </p>
      </div>
      <div className="sf-doc-stamp" aria-hidden="true">
        <span>{copy.stampTop}</span>
        <strong>{stamp}</strong>
        <span>{copy.stampBottom}</span>
      </div>
      <div className="sf-doc-fade" aria-hidden="true" />
    </div>
  );
}
