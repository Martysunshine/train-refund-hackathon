# BahnRefund: technical reference

Free, independent tool for DB long-distance delay compensation (Fahrgastrechte, Art. 19 VO (EU) 2021/782), in German and English.

A passenger uploads a photo of their ticket (instant result) or enters the journey by hand, sees the expected compensation on the site, and then asks for the claim by email. We send them a ready-to-forward claim and the official EU form with the journey filled in. **They send it to Deutsche Bahn themselves.** We do not file anything, do not touch the money, take no commission, and store only the passenger's email address (when they ask for the claim) and a daily visit count.

- **Manual for whoever deploys and runs the site: [DEPLOY.md](../DEPLOY.md).**
- **Setup, local test and Cloudflare deployment (reference):** [SETUP.md](SETUP.md).
- **Plan and rules:** [trainrefund.md](../trainrefund.md) and [trainrefund_reference.md](../trainrefund_reference.md). The rules sections stay valid; the phase 4 "authorized submission" idea is dropped (see below).

## Quick start

```sh
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

No API key is required for the by-hand calculator. The photo button needs `ANTHROPIC_API_KEY`; the claim email needs `DATABASE_URL` (a local database is used by default) and, for real delivery, `RESEND_API_KEY` and `EMAIL_LIVE=true`. Until then emails stay in sandbox: nothing reaches anyone.

## The flow

1. **First screen:** two buttons and no questions: *Upload ticket photo (instant result)* and *Enter it yourself*.
2. **Photo:** the browser scales the photo down, the server reads it with Claude (nothing is stored), and the amount for each delay band (under 60, 60–119, 120+ minutes) is shown at once, because a ticket does not show how late the train was. One tap picks the band. If the picture shows the delay, the exact amount is used.
3. **By hand:** the calculator form, unchanged in behaviour: ticket type, journey, fare, delay, a few yes/no questions.
4. **Result on the site:** the amount and how it was worked out. Single tickets: 25 % from 60 min, 50 % from 120 min. Return tickets: the same on half the price. Under €4 DB does not pay. Deutschlandticket and season tickets show DB's flat amounts and the official route.
5. **At the end:** the passenger enters their email address and presses *Email the refund claim to me*. The email contains a short guide, the claim to DB in German (first person, ready to send) and the pre-filled EU form as a PDF. The server recalculates the amount itself; it never accepts one from the browser.

## Architecture

```
src/lib/rules/         Pure rules engine db-domestic-v2 + acceptance fixtures (no I/O)
src/lib/ticket/        Ticket photo: file checks, reading → calculator answers, per-band results, journey cleaning
src/lib/agent/         Claude ticket reader (structured output) and a fake for tests
src/lib/claim-email/   Claim email composer, request validation, PDF attachment, send logic
src/lib/email/         Resend transport and the sandbox guard (EMAIL_LIVE)
src/lib/db/            Database access: Cloudflare D1 in production, PGlite/Postgres locally; contacts (email + send limit)
src/lib/eu-form/       Pinned EU form template (SHA-256) and PDF prefill
src/lib/copy/          All German and English strings
src/lib/config/env.ts  Runtime configuration and feature flags (server only)
src/components/flow/   Start card, instant result, claim email panel
src/components/        Calculator, result, journey line
src/app/               Pages and API routes (Next.js App Router)
scripts/               migrate, stats, check-links, check-release, Cloudflare wrapper
tests/e2e/             Playwright browser tests
```

Key decisions:

- **Rules first, integer money.** Amounts are computed in hundredths of a cent with a single half-up rounding. An exact amount below 4,00 € that would round to 4,00 € goes to official review. Deadlines never reject; journeys older than 12 months go to review. The AI only reads the ticket; every euro amount comes from the rules.
- **Nothing is sent or stored before the passenger asks for the claim.** The calculator makes no request. Reading a photo sends the file to the server and Anthropic for that request only.
- **We never see name, address or bank details.** The passenger writes them into the PDF themselves, and DB pays to the account in that form.
- **Email limits.** One claim email per address every two minutes and five a day, reserved atomically in the database; a per-IP limit keyed on Cloudflare's header; a honeypot; only cleaned journey fields can enter an email.
- **Configuration at runtime.** Every page renders per request, so Cloudflare variables decide features without a rebuild. The Cloudflare wrapper strips local `.env` values from the bundle.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run check` | Typecheck, lint, unit tests |
| `npm run test:e2e` | Browser tests (production build, in-memory database, no external service) |
| `npm run d1:migrate` | Create the tables in the production D1 database (`d1:migrate:local` for `npm run preview`) |
| `npm run db:migrate` | Apply migrations to a local or Postgres `DATABASE_URL` |
| `npm run stats` / `npm run stats:prod` | Visits and claim emails per day and the number of stored addresses, from the local database / from production D1. Add `--export` for the addresses as CSV (PowerShell: `npx tsx scripts/stats.ts --d1 --export`). |
| `npm run check:links` | Verify official links and the EU mail address |
| `npm run check:release` | Release gate (operator details, production flags) |
| `npm run preview` | Build for Cloudflare and run locally in workerd (reads `.dev.vars`) |
| `npm run deploy` | Build and deploy to Cloudflare Workers |

On Windows, run tests from `C:\…` with an upper-case drive letter; from `c:\…` the unit test runner fails to start.

## Configuration

See [.env.example](../.env.example) for local development and [.env.production.example](../.env.production.example) for what production needs and where each value lives. A `.env` file is never deployed: production settings are in `wrangler.jsonc`, and the two keys are set once with `npx wrangler secret put`. All values are server-side.

| Variable | Default | Meaning |
| --- | --- | --- |
| `SITE_ENV` | — | `production` allows indexing; anything else is noindex |
| `SITE_URL` | `http://localhost:3000` | Canonical origin |
| `DATABASE_URL` | — | Local runs: `pglite:./.data/pglite` / `pglite:memory`, or a Postgres URL. Not used in production. |
| `DB_BACKEND` | — | `d1`: use the Cloudflare D1 binding `DB`. Set in `wrangler.jsonc`, not by hand. Without any database the claim email button is hidden. |
| `ANALYTICS_ENABLED` | `false` | Daily visit and funnel counts (numbers only; needs `DATABASE_URL`) |
| `ANTHROPIC_API_KEY` | — | Reads ticket photos. Without it only the by-hand button is shown. |
| `RESEND_API_KEY` | — | Sends the claim email |
| `EMAIL_FROM` | `BahnRefund <antrag@bahnrefund.com>` | Sender; the domain must be verified in Resend |
| `EMAIL_LIVE` | `false` | `true`: email goes to the address the passenger typed. Anything else: to `SANDBOX_EMAIL`, or nowhere. |
| `SANDBOX_EMAIL` | — | Your inbox for testing; the subject shows the real recipient |
| `BT_SCHLUESSEL` | — | bahnhoftafel.de key for the optional delay lookup |

## What changed from the claims-service version

An earlier version on this branch filed claims for passengers (bank details, encrypted storage, back office, payouts, commission, AI handling of DB's replies, a synthetic submission demo). That direction was dropped: DB lists no email address for compensation claims other than the EU form route, and the passenger sending their own claim needs none of it. Dropping the old tables (`claims`, `outbox`, `claim_events`, `mock_provider_receipts`, `claim_files`, `claim_messages`, `settlements`) is a manual step after a row count, not a migration; see docs/SETUP.md §6.7.

Not legal advice. DB checks and decides every claim.
