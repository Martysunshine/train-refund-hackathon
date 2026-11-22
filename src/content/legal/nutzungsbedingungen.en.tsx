// DRAFT: requires review by a German lawyer before going live.
import Link from "next/link";
import { Value } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { RATE_LIMIT_TEXT } from "./limits";

export function NutzungsbedingungenEn() {
  const o = SITE.operator;
  return (
    <>
      <p>
        <em>This is a convenience translation. The German version is legally binding.</em>
      </p>
      <h1>Terms of use</h1>
      <p>Last updated: {SITE.termsUpdated}</p>

      <h2>1. Provider and scope</h2>
      <p>
        {SITE.name} is operated by <Value>{o.name}</Value> (“we”). These terms apply to your use of the {SITE.name}{" "}
        website. Details about the provider are in the <Link href="/impressum" prefetch={false}>legal notice</Link>.
      </p>
      <p>
        {SITE.name} is a hackathon prototype, not a business: {o.name} runs the website as a private person, without any
        intention to make a profit. {SITE.project.host} ran the hackathon and is not the operator.
      </p>

      <h2>2. What {SITE.name} does, and what it does not</h2>
      <ul>
        <li>
          <strong>Calculation:</strong> Based on the rules published by Deutsche Bahn (DB), we estimate what compensation
          you may be entitled to for a train delay.
        </li>
        <li>
          <strong>Reading your ticket (optional):</strong> A photo, screenshot or PDF of your ticket that you upload is
          read with the help of artificial intelligence to pre-fill fields.
        </li>
        <li>
          <strong>Preparing and sending the claim:</strong> When you ask for it, we email you a prepared claim text and the
          official EU form with your journey details.
        </li>
      </ul>
      <p>
        We do not submit a claim for you, we do not represent you towards DB, we do not receive any money for you, and we
        receive no commission or other payment from your compensation. You complete, sign and send the claim to DB
        yourself. DB examines the claim and decides on it.
      </p>

      <h2>3. Free of charge</h2>
      <p>Using {SITE.name} is free. You do not have to pay anything or create an account.</p>

      <h2>4. An estimate, not legal advice, no guarantee</h2>
      <p>
        The result is a non-binding estimate based on your details and the published rules. It is not legal advice and not
        a review of your individual case. Whether and how much compensation DB pays is decided by DB alone. Reading tickets
        can make mistakes. Check all details that were read, the result and the form before you send the claim. We give no
        guarantee that the calculation is correct, complete or up to date.
      </p>

      <h2>5. Your obligations</h2>
      <ul>
        <li>Give correct details.</li>
        <li>Use {SITE.name} only for your own journeys and claims, and make each claim only once.</li>
        <li>Enter only your own email address, or one you are entitled to use.</li>
        <li>
          Do not misuse the service: no automated bulk requests, no circumventing the technical limits, and no attacks on
          the website.
        </li>
      </ul>
      <p>If you break these rules, we may block your access.</p>

      <h2>6. Sending email</h2>
      <p>
        We send the prepared claim to the email address you enter for it. {RATE_LIMIT_TEXT.en} We cannot guarantee that the
        email will be delivered; check your spam folder if needed. How we process your address is described in the{" "}
        <Link href="/datenschutz" prefetch={false}>privacy policy</Link>.
      </p>

      <h2>7. Availability and changes to the service</h2>
      <p>
        We aim to run the service without interruption but do not owe any particular availability. We may change, suspend
        or discontinue the service.
      </p>

      <h2>8. Liability</h2>
      <p>
        We are liable without limit for intent and gross negligence, for injury to life, body or health, and under the
        Product Liability Act. For slight negligence we are liable only for breach of essential obligations, meaning those
        that make proper use of the service possible in the first place and that you can regularly rely on, and then only
        for the foreseeable damage typical for this kind of service. Otherwise our liability is excluded.
      </p>
      <p>
        In particular, we are not liable for whether DB accepts a claim, how much it pays, or whether you meet a deadline.
        You make the claim yourself and keep track of the deadline; DB states 12 months.
      </p>

      <h2>9. Trademarks and sources</h2>
      <p>
        “Deutsche Bahn”, “DB” and related marks belong to Deutsche Bahn AG. {SITE.name} is independent and not affiliated
        with it. The EU form is published by the European Commission.
      </p>

      <h2>10. Changes to these terms, applicable law</h2>
      <p>
        We may change these terms. The version published at the time you use the service applies. German law applies.
        Mandatory consumer protection rules of the country where you habitually live remain unaffected.
      </p>

      <h2>11. Contact</h2>
      <p>
        Questions about these terms? Write to us via the <Link href="/kontakt" prefetch={false}>contact page</Link>.
      </p>
    </>
  );
}
