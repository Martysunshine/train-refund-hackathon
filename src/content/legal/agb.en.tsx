// DRAFT: requires review by a German lawyer before going live.
import Link from "next/link";
import { Value } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { countryEn } from "./country";

export function AgbEn({ feePercent }: { feePercent: number }) {
  const o = SITE.operator;
  const fee = `${feePercent.toLocaleString("en-GB")}%`;
  const operatorContact = (
    <>
      <Value>{o.name}</Value>, <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>,{" "}
      {countryEn(o.country)}, email: <Value>{o.email}</Value>
    </>
  );

  return (
    <>
      <p>
        <em>This is a convenience translation. The German version is legally binding.</em>
      </p>
      <h1>Terms and conditions</h1>
      <p>for the {SITE.name} claim filing service</p>

      <h2>1. Who we are and what these terms cover</h2>
      <p>
        The provider is {operatorContact} (“we”). These terms apply to the contract under which you instruct us to file
        your claim for delay compensation under Article 19 of Regulation (EU) 2021/782 (rail passengers’ rights) with
        Deutsche Bahn (DB) on your behalf. The free calculator on our website is not part of this contract.
      </p>
      <p>
        {SITE.name} is independent and has no connection with Deutsche Bahn AG or its subsidiaries.
      </p>

      <h2>2. What we do for you</h2>
      <p>We file your claim if all of the following apply (pilot phase):</p>
      <ul>
        <li>one passenger,</li>
        <li>a paid one-way ticket (not a return ticket) for DB long-distance travel (ICE, IC or EC),</li>
        <li>the ticket was bought from DB,</li>
        <li>the journey was started and completed,</li>
        <li>you arrived at your destination at least 60 minutes late.</li>
      </ul>
      <p>Our service includes:</p>
      <ul>
        <li>
          We file the claim with DB in your name, as your representative. We use the official EU form for reimbursement
          and compensation requests and send it, together with your ticket and your authorisation, by email to the
          address published by DB.
        </li>
        <li>We ask DB to pay the compensation into our business account.</li>
        <li>We follow up on the claim, review DB’s replies and keep you updated by email.</li>
        <li>We pass on the money we receive from DB, minus our fee.</li>
      </ul>
      <p>
        Only DB decides on your claim. We cannot promise success or a particular amount of compensation. We do not take
        legal action or bring arbitration proceedings for you.
      </p>
      <p>
        We may decline to file a claim, for example if the conditions above are not met or the ticket cannot be read.
        We will tell you by email, and you will not incur any costs.
      </p>

      <h2>3. How the contract is concluded</h2>
      <p>
        You enter your journey details, upload your ticket and provide your name, address, email address, optionally
        your phone number, and your IBAN, BIC and account holder. Before submitting, you see a summary and can check and
        correct all details. By ticking the box you accept these terms, the authorisation and payment instruction
        (section 4) and the privacy notice. By submitting, you make a binding offer. The contract is concluded when we
        confirm receipt by email.
      </p>
      <p>
        The contract language is German. We store which version of these terms and of the authorisation you agreed to,
        and the time of your consent. You can view, save and print these terms on this page at any time.
      </p>

      <h2>4. Authorisation and payment instruction</h2>
      <p>
        You authorise us to file the compensation claim for the stated journey with DB in your name, to correspond with
        DB about it and to receive DB’s decision. You instruct DB to pay the compensation into our business account and
        authorise us to receive the payment on your behalf.
      </p>
      <p>
        You do <strong>not</strong> assign your claim to us. The claim remains yours. We act as your representative.
      </p>

      <h2>5. Automated processing</h2>
      <p>
        Processing is largely automated. Software, including an AI model, reads your ticket and DB’s replies. A person
        checks unclear cases. The software does not decide on your claim; only DB does.
      </p>

      <h2>6. Fee</h2>
      <p>
        We work for a success fee only. It is <strong>{fee}</strong> of the amount we actually receive from DB for your
        claim, including statutory VAT if applicable. We deduct the fee before passing the money on to you.
      </p>
      <p>
        If DB pays nothing, you pay nothing. In that case there is no fee and there are no other costs. We do not charge
        any other costs.
      </p>

      <h2>7. Payout</h2>
      <p>
        We transfer the rest to the IBAN you provided within 14 days after DB’s payment arrives in our account. We send
        you a statement by email.
      </p>
      <p>
        DB may pay the compensation for our claim directly to you instead of to us. If so, please let us know within 14
        days of receiving it. In this case you still owe the fee under section 6, calculated on the amount DB paid you. We
        will send you an invoice, payable within 14 days of receipt. If DB pays not because of our claim but because of a
        claim you had filed yourself before we filed ours, you owe no fee.
      </p>

      <h2>8. Your duties</h2>
      <ul>
        <li>Your details and the uploaded ticket must be true and complete.</li>
        <li>
          File each claim only once: do not file another claim for the same journey with DB or through another service
          while we are acting for you.
        </li>
        <li>Forward to us any message from DB about this claim that you receive directly.</li>
        <li>Tell us if DB pays you directly (see section 7).</li>
      </ul>

      <h2>9. Ending the mandate</h2>
      <p>
        You can revoke the mandate and the authorisation at any time, for example by email to <Value>{o.email}</Value>.
        If you do so before we have sent the claim to DB, we file nothing and you incur no costs.
      </p>
      <p>
        Once we have sent the claim, revoking does not undo the filing. We will no longer act for you after that. The
        fee still applies only to money DB actually pays on this claim. If it reaches us, we pass it on under section 7.
      </p>
      <p>Your statutory right of withdrawal (section 10) is not affected.</p>

      <h2>10. Right of withdrawal for consumers</h2>
      <p>If you are a consumer, you have a statutory right of withdrawal. The following uses the statutory model text.</p>

      <h3>Withdrawal instructions</h3>
      <p>
        <strong>Right of withdrawal</strong>
      </p>
      <p>
        You have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal
        period will expire after 14 days from the day of the conclusion of the contract.
      </p>
      <p>
        To exercise the right of withdrawal, you must inform us ({operatorContact}) of your decision to withdraw from
        this contract by an unequivocal statement (e.g. a letter sent by post or email). You may use the attached model
        withdrawal form, but it is not obligatory.
      </p>
      <p>
        To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of
        the right of withdrawal before the withdrawal period has expired.
      </p>
      <p>
        <strong>Effects of withdrawal</strong>
      </p>
      <p>
        If you withdraw from this contract, we shall reimburse to you all payments received from you, including the
        costs of delivery (with the exception of the supplementary costs resulting from your choice of a type of
        delivery other than the least expensive type of standard delivery offered by us), without undue delay and in any
        event not later than 14 days from the day on which we are informed about your decision to withdraw from this
        contract. We will carry out such reimbursement using the same means of payment as you used for the initial
        transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of
        such reimbursement.
      </p>
      <p>
        If you requested to begin the performance of services during the withdrawal period, you shall pay us an amount
        which is in proportion to what has been provided until you have communicated to us your withdrawal from this
        contract, in comparison with the full coverage of the contract.
      </p>
      <p>
        <strong>Early expiry of the right of withdrawal</strong>
      </p>
      <p>
        By ticking the box before submitting, you expressly request that we start the service immediately, before the
        withdrawal period ends. You also confirm that you know your right of withdrawal expires once we have fully
        performed the service.
      </p>
      <p>End of withdrawal instructions</p>

      <h3>Model withdrawal form</h3>
      <p>(Complete and return this form only if you wish to withdraw from the contract.)</p>
      <ul>
        <li>To {operatorContact}:</li>
        <li>
          I/We (*) hereby give notice that I/we (*) withdraw from my/our (*) contract for the provision of the following
          service: filing a compensation claim with DB for the journey on ________ from ________ to ________
        </li>
        <li>Ordered on: ________</li>
        <li>Name of consumer(s): ________</li>
        <li>Address of consumer(s): ________</li>
        <li>Signature of consumer(s) (only if this form is notified on paper): ________</li>
        <li>Date: ________</li>
      </ul>
      <p>(*) Delete as appropriate.</p>

      <h2>11. Liability</h2>
      <p>
        We are liable without limitation for intent and gross negligence, for injury to life, body or health, and under
        the German Product Liability Act (Produkthaftungsgesetz).
      </p>
      <p>
        For slight negligence, we are liable only if we breach an essential contractual obligation. This is an
        obligation without which the contract cannot be properly performed and on whose fulfilment you may regularly
        rely, for example passing on the money on time. In this case our liability is limited to the foreseeable damage
        typical for this type of contract. Otherwise we are not liable for slight negligence.
      </p>
      <p>We give no guarantee that DB will accept your claim or pay a particular amount.</p>

      <h2>12. Data protection</h2>
      <p>
        How we process your data is explained in our{" "}
        <Link href="/datenschutz" className="text-link">
          privacy notice
        </Link>
        .
      </p>

      <h2>13. Applicable law and dispute resolution</h2>
      <p>
        German law applies. If you are a consumer, the mandatory consumer protection rules of the country where you
        habitually reside remain unaffected.
      </p>
      <p>
        The European Commission’s online dispute resolution platform (ODR platform) was discontinued on 20 July 2025. We
        are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration
        board.
      </p>
    </>
  );
}
