# TrainRefund rules and implementation reference

> **Update, 22 November 2026.** The product direction changed: BahnRefund no longer files claims for passengers. The passenger calculates here (photo or by hand), receives a ready-to-send claim and the pre-filled EU form by email, and sends it to DB themselves. Phase 4 ("authorized submission", mock provider, status pages, payouts) was removed and is no longer planned. Return tickets are now calculated on half the price paid (rules `db-domestic-v2`). The rules, fixtures and calculation sections below remain the source for the calculator. See docs/TECHNICAL.md.

**21 November 2026 · Companion to [trainrefund.md](trainrefund.md)**

Use these rules and fixtures to implement the calculator and filing adapters. The public pilot covers the ticket type specified in the roadmap. DB determines the actual entitlement and payment.

## 1. Rule sources and calculation

| Rule | Behaviour |
| --- | --- |
| Delay basis | Compare actual and scheduled arrival at the final destination under the ticket or through-ticket. Use the itinerary sold for the journey as the scheduled baseline and account for the actual reroute. A train's departure or intermediate-stop delay is insufficient. |
| 0–59 completed minutes | No standard Article 19 delay compensation for the supported single journey. Other rights can still apply. |
| 60–119 completed minutes | Estimate 25% of the eligible fare. |
| 120 or more completed minutes | Estimate 50% of the eligible fare. |
| DB minimum | DB applies a €4 minimum for standard delay-compensation payouts. An amount of exactly €4 clears the threshold. The regulation allows operators to set a threshold of at most €4 per ticket. |
| Known delay at purchase | Article 19 excludes delay compensation if the passenger was informed of the delay before buying the ticket. Route disputed or unknown facts to official review. |
| Fare already reimbursed | Article 19 applies to the ticket cost that has not been reimbursed under Article 18. Route known full reimbursement to the official service for any remaining issues. Route partial or unclear reimbursement for review. |
| Exceptions | The operator can prove a qualifying extraordinary circumstance, passenger fault or certain third-party conduct. Treat a credible flag as a reason for review. Disruption codes alone are insufficient for an automatic rejection. Strikes by the operator's own staff fall outside the third-party exemption. |
| Reimbursement and extra costs | Article 18 provides other choices when the expected destination delay is at least 60 minutes. A passenger who gave up travel may have reimbursement rights. Rerouting, hotel, alternative transport and reservations have separate criteria. Link to DB or the responsible operator for those cases. |
| Tickets beyond the pilot | Through-ticket connections and separately sold tickets can have different treatment under Article 12. The booking number alone does not establish which rules apply. Return-trip pricing, season tickets and other carriers need verified rules of their own. |
| Timing | Prompt passengers to apply promptly. DB publishes a 12-month instruction for DB claims. Article 28(2) specifies three months for the railway's complaints-handling mechanism. DB's FAQ also attributes 12 months to EU complaints, which conflicts with the Article 28 text. Send older journeys to the responsible operator for review and leave deadlines out of the calculator's rejection logic. |

Sources for these rules are [EU Regulation 2021/782, Articles 12, 18, 19, 20 and 28](https://eur-lex.europa.eu/eli/reg/2021/782/oj/eng), [DB passenger-rights rules](https://www.bahn.de/service/informationen-buchung/fahrgastrechte/rechtliche-regelungen), and [DB's deadline FAQ](https://www.bahn.de/faq/innerhalb-welcher-frist-kann-ich-meine-fahrgastrechtsansprueche-geltend-machen).

### Engine inputs and outputs

Use a pure synchronous calculation with a rules version such as **db-domestic-single-v1**. Keep the rule effective date, source links and fixtures with the version. Pass the current date into validation to make the fixtures reproducible.

| Input | Contract |
| --- | --- |
| Ticket and operator | Enumerate the supported paid domestic one-way DB long-distance ticket and fallback product categories. Keep seller and carrier distinct when extending coverage. |
| Journey outcome | Distinguish arrived, ongoing or arrival unknown, never started, and abandoned. An arrived journey can carry a cancellation or rerouting flag. Select the branch before requiring fare or delay. |
| Fare | Parse the validated decimal string as integer euro cents. Both 80,00 and 80.00 become 8000. Allow up to two decimal places. Reject malformed values, negatives and unsupported currencies. Use the passenger's paid rail fare. Free or zero-fare tickets fall outside this pilot. If reservations or other charges cannot be separated, request clarification or route to official review. |
| Trip date and arrival delay | Require the scheduled journey date and a nonnegative whole-minute destination delay for a completed trip. Validate dates against Europe/Berlin. Accept 0 for early or on-time arrival. Reject future dates for completed journeys. If arrival timestamp entry is added later, capture full dates and offsets, handle midnight and DST, and floor elapsed seconds to completed minutes. |
| Eligibility facts | Ticket validity, disclosure before purchase, prior fare reimbursement and prior claim filing. Accept an explicit unsure answer and distinguish it from a missing response. Verify ticket coverage if a connection was missed. |
| Evidence | Manual delay is passenger-reported. For a future feed, preserve the source, matching journey identity and whether the time is forecast, recorded actual, unavailable or conflicting. |

Return a discriminated result with a stable reason code, rules version and official route. Include rate and estimated cents only where those fields have a defined value. Format money for German readers at render time.

| Result | User-facing outcome |
| --- | --- |
| eligible_estimate | Show delay, rate and estimated cents. Offer the official filing path. |
| no_standard_compensation | Explain the under-60-minute rule, below-minimum payout, known pre-purchase disclosure or full fare reimbursement as appropriate. Keep related passenger rights visible. |
| needs_information | Focus the missing or invalid field. If the trip is ongoing, show travel assistance and let the traveller come back after arrival. |
| official_review | Explain the ambiguity, show the relevant official route and leave the estimated amount blank. |
| outside_pilot | Explain which ticket or claim type the pilot covers and show the applicable official route. |
| follow_up | A claim already filed goes to the operator's follow-up or dispute instructions. |

**Decision order**

1. Identify a prior filing and return follow-up before offering another filing action.
2. Route unsupported trip and ticket types. An unfinished trip with no actual arrival gets travel guidance.
3. Validate the remaining facts needed for the supported journey. A confirmed invalid ticket goes to official review. Once the valid ticket and destination delay are confirmed, return the under-60 result when applicable without evaluating exceptional circumstances.
4. From 60 minutes, check disclosure, reimbursement, through-ticket coverage where relevant and possible extraordinary circumstances. For material unknowns use official review. Clear prior disclosure or full Article 18 fare reimbursement yields the relevant no-compensation reason.
5. Multiply the integer fare in cents by 25 or 50 and keep the result in hundredths of a cent until payout comparison and rounding. Round half up once to integer cents for the estimate. If the exact amount is below 400 cents but rounds to 400 cents, use official review until DB's rounding order is confirmed. Other amounts below €4 show no payout. Exactly 400 cents clears the minimum. Verify rounding with the provider before using it for automated submission.

### Acceptance fixtures

Use a valid, paid, domestic, one-way DB long-distance ticket with no prior reimbursement, filing or disqualifying facts unless stated otherwise.

| Journey or input | Expected result |
| --- | --- |
| €80 fare, 59 min late at destination | No standard compensation |
| €80 fare, 60 or 119 min late | €20.00 estimate |
| €80 fare, 120 min late | €40.00 estimate |
| €80 fare, 87 min late | €20.00 estimate |
| €15.96 fare, 60 min late | No payout. Calculated amount €3.99. |
| €16.00 fare, 60 min late | €4.00 estimate |
| €8.00 fare, 120 min late | €4.00 estimate |
| €15.99 fare, 60 min late | Official review. €3.9975 falls below the threshold before rounding. |
| €16.02 fare, 60 min late | €4.01 estimate under the pilot rounding convention |
| Train departs 90 min late but passenger reaches the ticketed destination 40 min late | No standard delay compensation |
| Missed connection on the same ticket, final arrival 130 min late, fare €90 | €45.00 estimate |
| Missed connection with unclear ticket coverage | Official review |
| Rerouted after cancellation and arrived 70 min late, fare €60 | €15.00 estimate when otherwise in scope |
| Cancelled and abandoned, expected delay of 75 min | Official reimbursement route |
| €80 fare, 65 min late, disclosed at purchase | No standard compensation |
| €80 fare, 65 min late, fare partially reimbursed | Official review |
| €80 fare, 125 min late, credible evidence of possible extraordinary circumstances | Official review |
| Ticket already claimed | Follow-up only |
| Deutschlandticket, return ticket, international or group booking | Outside pilot with an applicable official route |
| Future trip or missing actual delay | Validation or travel guidance |
| Fare 29,90 | Parse to 2990 cents |
| Fare 29,901, negative input or multiple decimal separators | Field validation error |
| Future timestamp helper, scheduled 23:45 and actual 00:50 next day at the same time offset | 65 completed minutes |

## 2. Official interfaces and evidence

| Channel | Current use |
| --- | --- |
| [DB passenger-rights overview](https://www.bahn.de/service/informationen-buchung/fahrgastrechte) | DB account route, official PDF and postal instructions, and additional filing options. Use as the general fallback. |
| [DB order search](https://www.bahn.de/buchung/meine-reisen) | For eligible digital tickets outside a DB account. The traveller enters the order number and surname on DB. |
| [DB instructions for the EU form](https://www.bahn.de/faq/eu-formular) and the [European Commission's editable form](https://transport.ec.europa.eu/transport-themes/passenger-rights/rail-passenger-rights_en) | DB lists EUAntragFGR@deutschebahn.com and suggests the subject “Fahrgastrechte: EU-Antragsformular”. The passenger completes and confirms the form as instructed, attaches supporting materials and sends it. Verify the recipient, formats, template and instructions before release. The form is set out in [Implementing Regulation 2024/949](https://eur-lex.europa.eu/eli/reg_impl/2024/949/oj). |
| [Participating operators](https://www.bahn.de/service/informationen-buchung/fahrgastrechte/service-center) and [DB dispute instructions](https://www.bahn.de/service/informationen-buchung/fahrgastrechte/fahrgastrechte-schlichtung) | Verify the correct claims recipient and follow-up path. Ticket seller and carrier can differ. Use the service centre for other operators where participation and journey type are confirmed. |
| [DB Timetables](https://developers.deutschebahn.com/db-api-marketplace/apis/product/timetables) and [OpenBoards documentation](https://developer-docs.deutschebahn.com/doku/apis/Open-API-Baustein-OpenBoards-14071662) | Optional arrival evidence. DB's Timetables listing describes a move toward OpenBoards. Plans and forecasts help match a service. Verify actual-arrival availability, history, credentials, commercial terms and retention rights before integrating. |

For a delay lookup, use the German station ID, scheduled service date and destination arrival time, operating carrier and train identifier where available. For reroutes, identify the service on which the passenger reached the destination. Require a confident match to one service. Ask the passenger to choose when there are several candidates. Keep forecast, recorded arrival and passenger-reported delay distinct. A timeout, missing history or unmatched journey falls back to manual input.

## 3. Provider inquiry and submission contract

Ask DB Fernverkehr / the Servicecenter Fahrgastrechte or an authorized partner to confirm these items in writing.

- **Access** · Is there a supported third-party intake API or another approved automated channel for Article 19 claims? Who authorizes use and handles commercial onboarding?
- **Scope** · Which tickets, operators and claim types are accepted? Which fields establish passenger authority, valid fare and evidence?
- **Channel** · Is an automated sender permitted? Does DB accept EU-form emails from authorized third-party automated senders? Can the operator acknowledge unique deliveries and return status? The published passenger email instructions establish a passenger filing route.
- **Protocol** · Request API documentation or the written intake specification, test access, attachments, quotas, expected responses, retry rules, idempotency and status or reconciliation procedures.
- **Payout and agreements** · Confirm who pays whom, authority and signature requirements, how withdrawal works before dispatch, who responds to passengers and the required data-processing and security terms.

Build a mock adapter with synthetic fixtures for the hackathon. Implement a live adapter against a documented interface. Use the public DB portal as a passenger-operated route. Keep DB credentials, session tokens and order lookup details out of TrainRefund.

### Server-side behaviour after approval

| Stage | Meaning |
| --- | --- |
| Reviewed → Queued → Sending | Passenger reviewed and authorized the exact payload. A worker has taken responsibility for dispatch. |
| Submitted → Approved → Paid | Verified provider receipt, decision and payment, respectively. |
| Needs reconciliation | A timeout or disconnect left acceptance uncertain. Check provider status before retrying. |
| Failed or Rejected | A definitive failure to submit or an operator decision against the claim, respectively. |
| Cancelled | Passenger or operator of TrainRefund stopped the queued attempt before dispatch. |

- Store the reviewed payload version, passenger authority, rule version, owner, provider, state and external claim reference when available. Use expiring, revocable access links or an authenticated account for private status. Redact passenger data from application logs.
- Write claim and outbox atomically. Use a unique submission attempt key, atomic worker leasing and a claim-level uniqueness policy scoped to the passenger, journey and claim type. Define the fingerprint against provider requirements so eligible claims for other passengers or journeys remain possible.
- On a definitive pre-acceptance failure, follow the provider's correction or retry procedure. On an uncertain timeout, reconcile before resending unless documented provider idempotency makes the same attempt key safe to retry. Keep the external filing fallback disabled while duplicate risk remains. Retain the original attempt history if a corrected attempt is allowed.
- Verify status callbacks and handle replay and out-of-order delivery, or poll using documented access. Show only confirmed states. When status access is limited, direct further follow-up to the appropriate channel.
- Collect attachments and bank details if the approved channel requires them. Use private storage, authorized downloads, narrow access, file limits, content validation and scanning before forwarding. Keep payout direct to the traveller wherever the provider permits.

## 4. Scope reviews and data handling

- **Public pilot** · Identify the actual business, provide applicable Impressum and privacy information, document server and analytics processing and explain the DB handoff. Verify the legal basis and design for optional usage measurement before collecting it. Document processor terms where applicable. Minimize collection and set retention to match the purpose. [German Digital Services Act, § 5](https://www.gesetze-im-internet.de/ddg/__5.html) · [GDPR, Articles 5, 6, 13, 28 and 32](https://eur-lex.europa.eu/eli/reg/2016/679) · [TDDDG, § 25](https://www.gesetze-im-internet.de/tdddg/__25.html)
- **Representation or monetization** · Have German counsel assess the precise workflow, including individualized legal assessment, filing on behalf of passengers, fees, claim assignment or collection, and disputes. The RDG may require specific authorization or a properly authorized provider. Passenger permission and regulatory authorization address separate requirements. [German Legal Services Act, §§ 2, 3, 5 and 10](https://www.gesetze-im-internet.de/rdg/)
- **Approved live submission** · Document controller and processor roles, lawful basis by purpose, provider disclosures, authority terms, retention and deletion. Keep marketing consent separate. Record the authority accepted for the specific recipient and reviewed payload. Define how pending cases, statutory obligations and backups affect deletion. Verify access controls and incident handling before receiving real documents. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679)
