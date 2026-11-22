# TrainRefund product roadmap

> **Update, 22 November 2026.** The product direction changed: BahnRefund no longer files claims for passengers. The passenger calculates here (photo or by hand), receives a ready-to-send claim and the pre-filled EU form by email, and sends it to DB themselves. Phase 4 ("authorized submission", mock provider, status pages, payouts) was removed and is no longer planned. Return tickets are now calculated on half the price paid (rules `db-domestic-v2`). The rules, fixtures and calculation sections below remain the source for the calculator. See docs/TECHNICAL.md.

**21 November 2026 · Germany · Hackathon build and public proof of concept**

A passenger enters their journey details, gets an estimate of the compensation they could receive, and takes the shortest available route to file. Start with a single German-language form for domestic DB long-distance journeys. The passenger can file through DB from day one. Enable submission from TrainRefund when DB or an authorized partner provides an approved integration.

Use this file to sequence the build. Use [trainrefund_reference.md](trainrefund_reference.md) for the rules, fixtures, filing channels and integration requirements.

## Build order

- **0. Lock the pilot scope and start the DB inquiry**
  - Freeze the ticket types, rules and filing routes for the pilot.
  - Ask DB and potential authorized partners about claim submission access in parallel.
- **1. Build the form and calculator**
  - Identify the journey type, collect the fare and delay, and calculate the estimate.
  - Explain the result and show the next action on the same page.
- **2. Connect the official filing routes**
  - Direct the passenger to the appropriate DB entry point.
  - Add a passenger-sent EU form option after verifying the PDF and email flow.
- **3. Ship the public proof of concept**
  - Verify scope, copy, accessibility, privacy and the live links.
  - Deploy to a dedicated domain and measure how many passengers proceed to file.
- **4. Add authorized submission and status**
  - Implement the provider contract, passenger authority, durable dispatch and reconciliation.
  - Run a partner-approved pilot before enabling the feature publicly.
- **5. Expand based on pilot results**
  - Add delay data, more ticket types and operators, then test pricing if the economics support it.

## 0. Pilot scope

| Decision | Pilot choice |
| --- | --- |
| Audience | Any visitor can check a journey without an account. The journey and ticket rules determine compensation. |
| Supported case | One passenger with a valid, paid, domestic, one-way ticket bought directly from DB for a completed ICE or IC/EC journey carried by DB. A missed connection or reroute can qualify when the relevant legs are covered by the same ticket. |
| Digital submission | The passenger files directly on the official DB site. The product explains this before the handoff. |
| Alternate filing | Link to DB's official passenger-rights instructions. Add a streamlined passenger-sent EU form option as described below. |
| Other cases | Return trips, group tickets, separate-ticket connections, passes including Deutschlandticket, regional-only journeys, international journeys, non-DB or unclear carriers, abandoned trips and additional expenses get an applicable official next step. |
| Commercial model | Free pilot. DB pays the passenger through its own process. Evaluate pricing after measuring the extra value the service provides. |
| Public identity | Use a distinct product name and domain. Identify the operating company and describe the service as independent of Deutsche Bahn. |

**Headline** · *Zug verspätet? Prüfe deine mögliche Entschädigung.*

**Form button** · *Entschädigung berechnen*

**Estimate label** · *Voraussichtliche Entschädigung*

**Official filing button** · *Antrag bei der DB stellen*

Use *Entschädigung* for completed journeys and *Erstattung* when describing unused travel or reimbursable costs. The product name can use “refund” as a broad term.

## 1. Form and result

Use a single mobile-first page with a short header, one form card, an inline result and a footer with Impressum, Datenschutz and Kontakt. Use German by default. Keep strings in one place for future translation.

| Step | Inputs | Behaviour |
| --- | --- | --- |
| Identify the case | Ticket type and trip outcome. Use one structured ticket selector and one journey-outcome selector. | For unsupported products or trips that were cancelled and never completed, show the appropriate official action immediately. Travellers who reached their destination after a cancellation or reroute can continue. |
| Enter fare and delay | Fare actually paid for the passenger's journey, journey date and arrival delay in whole minutes at the destination on the ticket. | Accept German decimal commas and decimal points. Enter the delay directly. If the trip is ongoing or the arrival is unknown, show official real-time help and invite the passenger to calculate after arrival. |
| Confirm claim context | Valid ticket, any known delay disclosure before purchase, whether the ticket fare has already been reimbursed, and whether a claim has already been filed. For disrupted connections, verify that all relevant legs are on the same ticket. | Use compact conditional questions and an explicit “unsure” option. A filed claim goes to follow-up. Unclear cases get the official route with a short explanation. |
| Show the estimate | Estimated euro amount, applicable percentage and arrival delay, one sentence explaining the result, and one primary action. | Leave the form editable. Recalculate when the passenger submits an edit. Show the scope of the result even when there is no payout estimate. |
| Select the DB route | Ticket saved in a DB account, digital guest purchase, or unknown. Ask only at handoff if needed. | Account holders use DB's passenger-rights instructions. Guest passengers enter the order number and traveller surname on DB's order-search page. When uncertain, open DB's overview. |

For an eligible example show *Voraussichtliche Entschädigung: 20,00 €* and *80,00 € Fahrpreis × 25 % bei 87 Minuten Verspätung am Zielbahnhof.* Below the main action show *Du reichst den Antrag bei der DB ein. Die DB prüft deinen Anspruch.* Under 60 minutes, explain the completed-journey delay rule and keep a link for other passenger rights. Give unsupported tickets and missing data their own result.

Use visible labels, keyboard navigation, mobile-friendly inputs, error summaries, accessible status announcements and a clearly labelled official outbound link. Validate on submit and keep values when a field is invalid. Cover 360 px mobile screens and test German screen-reader output for the amount. The calculator works with manual delay entry even if rail feeds are unavailable.

### Implementation defaults

- Use Next.js with TypeScript, a small CSS layer and one deployment. Keep the public pilot calculator in the browser. Reuse the same pure rules module on the server when authorized submission is introduced.
- Organize the implementation into input validation, compensation rules, official route links and German result copy. Keep deterministic fixture tests beside the rules. Use the output contract and cases in the reference.
- Keep passenger inputs in memory. The public calculator needs no application account, database or claim intake endpoint. Exclude passenger input from URLs, analytics, logs, browser persistence, session replay and error reports.
- Start with passenger-reported arrival delay. If a lookup later improves completion, build a server-side read-only adapter. See the reference for matching and evidence requirements.

## 2. Filing paths

| Path | Passenger action | TrainRefund behaviour |
| --- | --- | --- |
| DB account | Open DB, select the journey and choose *Entschädigung beantragen*. | Show the official link and the estimate. |
| DB digital guest | Open DB's order search, enter the order number and traveller surname, and choose *Entschädigung beantragen*. | Link to DB and explain which details to have ready. |
| Passenger-sent EU form | Review and complete the official form, attach the ticket and other required documents, then send the email from their mail client. | Link to the official editable form. Open a draft with only DB's published recipient and subject. Show copyable details if no mail client is available. |
| Other ticket or claim type | Follow the operator's instructions or the DB overview for supported cases. | Give a short explanation and a specific next action. If the carrier is unclear, ask the passenger to check the ticket. |

An email draft requires the passenger to attach the completed form and ticket. Show this as a checklist. Use labels that describe the action, such as *E-Mail-Entwurf öffnen* or *Formular herunterladen*. Treat the EU form as a secondary path and tell passengers to file each claim once. A link click, draft or download does not confirm filing.

Add PDF prefilling after the basic handoff works. Verify and reuse the current official editable template, pin its version and field mapping, and prefill journey fields locally if the PDF supports it. Keep the form editable and test its accessibility. Let the passenger complete personal details, payout fields, signature or confirmation, and attachments. Link to the original form and show the manual checklist if the template changes or prefilling fails.

Ask for origin, ticketed destination, train and planned or actual travel times only when the passenger chooses to prepare that form and the current template calls for them. Reuse the journey date and any existing answers. The estimate uses the shorter form.

## 3. Hackathon delivery and public pilot

| Milestone | Work to complete | Definition of done |
| --- | --- | --- |
| First build | Create the form, rules, German result copy and official link routing. | A visitor can estimate and continue to DB. Boundary cases pass against the reference fixtures. |
| Hackathon demo | Run a completed trip, a cancellation or pass fallback and a synthetic partner submission. | Demo data are visibly labelled. The synthetic adapter records a simulated receipt. The public path opens DB for the passenger to file. |
| Release candidate | Deploy staging, verify the German copy and official links, add legal and support pages, and test on mobile and desktop. | The release owner verifies scope, deployment, privacy and accessibility. Network inspection confirms that the calculator's inputs stay local. |
| Public release | Publish the independent product domain with HTTPS, a working contact channel and tested filing paths. Keep staging out of search results. | The live site explains who files, who verifies the claim and who pays. Check the public journey from form to external handoff. |
| Two-week pilot | Recruit high-intent German travellers and collect feedback on the result and handoff. | Use funnel and interview evidence to decide whether to pursue partner access, simplify the product or stop the experiment. |

**Release checks**

- Cover monetary thresholds, input validation, rule precedence and alternative routes with unit fixtures. Browser tests cover positive, zero, out-of-scope, cancelled or incomplete journeys, German decimal input, invalid fields, guest handoff and the official overview fallback.
- Smoke-test the direct links and EU draft. Verify the full submission route with a genuine eligible journey when one is available and the passenger chooses to file it. Keep synthetic claims in demo and test environments.
- Have the release owner confirm the legal entity, German-language privacy notice, support process and independent branding. Use the reference for legal review of public copy and any move into representation, fees or claim collection.
- Keep the public calculator deployable without DB credentials. Configure the canonical domain, TLS, uptime checks without form values, and rollback to the last working release. If a filing route changes, keep the calculator available and link to the official overview while fixing it.

### Market the first version

Start with searches such as *DB Entschädigung berechnen* and *Zug 60 Minuten zu spät*. Share in rail or travel communities that welcome self-promotion and recruit people with a real delayed journey. Lead with a quick compensation estimate and a direct path to file. Market one-click filing when the live integration supports it.

Measure aggregate counts for form starts, estimates by result type, official route opens by route, and optional passenger-reported filing. Count each event once per form attempt in memory. Use positive estimates as the denominator for the eligible handoff rate. Keep outbound clicks, passenger-reported filing and any provider-confirmed outcomes distinct. Collect no booking details, fare values, station pairs, journey times or persistent identifiers in analytics. Use interviews and observed walkthroughs while any measurement setup is under review.

For a two-week pilot, aim for 30 in-scope completed checks, an official route open on half of positive estimates, and five observed walkthroughs that compare the product with filing directly on DB. These thresholds are working assumptions. Ask participants how long each route takes, where they redo work and what automatic filing would change. Record an inconclusive result if there are too few observations. Use a click as evidence of intent to continue.

## 4. Authorized application pipeline

**External dependency** · DB publishes passenger-operated web and app routes and a route for passenger-sent EU forms. A public third-party claim-submission API could not be verified. Obtain a documented claim intake channel and permission to use it before enabling live dispatch. [DB filing channels](https://www.bahn.de/service/informationen-buchung/fahrgastrechte) · [DB's EU form instructions](https://www.bahn.de/faq/eu-formular)

1. **Founder and integration owner** · Contact DB Fernverkehr / the Servicecenter Fahrgastrechte through an official business channel, or an intermediary authorized to file for passengers. Verify access, contracts, test environment and ticket coverage using the questions in the reference.
2. **Backend** · Add a server-side adapter for the provider's documented intake, receipt and status interfaces. Add review and a clearly labelled *Antrag verbindlich einreichen* action. Show the recipient, submitted fields, payout arrangement and any required authority. Collect only the data required for that channel.
3. **Durable dispatch** · Use Postgres for the claim record and an outbox written in one transaction. A worker sends the authorized claim with a stable idempotency key. Track receipts, failures and ambiguous outcomes. Prevent duplicate dispatch from repeat clicks, concurrent workers and retries.
4. **Status** · Keep status access private. Show “submitted” when the provider acknowledges receipt. Map approval and payment from verified provider information. Give passengers a support path for incomplete submissions and rejections.
5. **Release gate** · Verify written channel authorization, sandbox results, the passenger authority requirements, legal and data-processing arrangements, and a successful approved live pilot case. Use a server-side kill switch. Keep the passenger-operated alternative for journeys with no pending or confirmed submission.

If access remains unavailable, continue testing the estimate and official handoff. Use the pilot to measure whether the EU form assistance reduces work for passengers.

## 5. Expansion order

1. Use pilot data to choose between reducing re-entry with ticket intake and improving delay lookup. Verify commercial data access and matching before promising automatic detection.
2. Add versioned rules for regional services, return trips, season tickets, multi-passenger bookings and other carriers according to demand and verified filing routes.
3. Add ticket forwarding or proactive delay monitoring when repeat-use demand justifies it and authority, retention and submission are established for that workflow.
4. Test pricing after measuring claims filed and paid, support cost, authorization drop-off and acquisition cost. Keep the gross entitlement and any service fee visible separately. At a hypothetical 25% fee on a €20 payout, revenue is €5 before costs.
