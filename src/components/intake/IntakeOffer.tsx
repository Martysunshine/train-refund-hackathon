"use client";

import { useRouter } from "next/navigation";
import { setIntakeDraft } from "@/lib/claims/draft";
import { useCopy } from "@/lib/i18n/client";
import { feePercentLabel, splitFee } from "@/lib/money/fee";
import type { ClaimFacts, EligibleEstimate } from "@/lib/rules/types";

interface Props {
  result: EligibleEstimate;
  facts: ClaimFacts;
  feeBps: number;
  onStart?: () => void;
}

/** "We file for you" offer on an eligible result, with the money split shown up front. */
export function IntakeOffer({ result, facts, feeBps, onStart }: Props) {
  const router = useRouter();
  const { claims, fmt } = useCopy();
  const t = claims.offer;
  const split = splitFee(result.estimatedCents, feeBps);
  const pct = feePercentLabel(feeBps);

  function start() {
    setIntakeDraft({
      facts: {
        disruption: facts.disruption ?? "none",
        fare: facts.fare ?? "",
        journeyDate: facts.journeyDate ?? "",
        arrivalDelayMinutes: String(facts.arrivalDelayMinutes ?? ""),
        disclosedBeforePurchase: "no",
        fareReimbursement: "none",
        ...(facts.sameTicket ? { sameTicket: facts.sameTicket } : {}),
        ...(facts.extraordinaryCircumstances ? { extraordinaryCircumstances: facts.extraordinaryCircumstances } : {}),
      },
      estimate: {
        fareCents: result.fareCents,
        estimatedCents: result.estimatedCents,
        ratePercent: result.ratePercent,
        delayMinutes: result.delayMinutes,
      },
    });
    onStart?.();
    router.push("/einreichen");
  }

  return (
    <section className="intake-offer" aria-labelledby="intake-offer-title">
      <h3 id="intake-offer-title" className="intake-offer-title">
        {t.title}
      </h3>
      <p className="intake-offer-body">{t.body(pct)}</p>
      <dl className="money-split">
        <div>
          <dt>{t.split.gross}</dt>
          <dd>{fmt.money(split.grossCents)}</dd>
        </div>
        <div>
          <dt>{t.split.fee(pct)}</dt>
          <dd>− {fmt.money(split.feeCents)}</dd>
        </div>
        <div className="money-split-total">
          <dt>{t.split.payout}</dt>
          <dd data-testid="offer-payout">{fmt.money(split.payoutCents)}</dd>
        </div>
      </dl>
      <button type="button" className="btn btn-primary btn-block" onClick={start}>
        {t.cta}
      </button>
      <p className="intake-offer-or">{t.or}</p>
    </section>
  );
}
