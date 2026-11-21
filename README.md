# TrainRefund

Independent German-language calculator for DB long-distance delay compensation (Fahrgastrechte, Art. 19 VO (EU) 2021/782). A passenger enters the journey, sees the expected compensation, and takes the shortest official route to file with DB. Includes a demo of authorized submission against a synthetic provider.

- **Plan and rules:** [trainrefund.md](trainrefund.md) (roadmap) and [trainrefund_reference.md](trainrefund_reference.md) (rules, fixtures, contracts).
- **Setup, local test and Cloudflare deployment:** [docs/SETUP.md](docs/SETUP.md).
- **Access inquiry to DB (German draft):** [docs/db-anfrage.md](docs/db-anfrage.md).

## Quick start

```sh
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

No API key or external service is required. The demo pipeline uses an embedded local database (PGlite) until you configure Postgres.

## What is built

| Roadmap phase | Status |
| --- | --- |
| 1. Form and calculator | Single mobile-first page. Ticket and outcome selectors route unsupported cases immediately; fare (German comma or point), date, destination delay; compact ja/nein/unsicher questions; error summary; inline result with screen-reader announcement. |
| 2. Official filing routes | DB account / guest order search / overview by booking channel. EU form path: official PDF, `mailto:` draft with only DB's published recipient and subject, copyable details, checklist, and in-browser prefill of the pinned official PDF. |
| 3. Public proof of concept | Impressum, Datenschutz, Kontakt from one config file; security headers; noindex outside production; health endpoint; aggregate funnel counters (off by default); link and release checks; Cloudflare Workers deployment. |
| 4. Authorized submission | Postgres claim + outbox in one transaction, idempotent submission key, claim fingerprint uniqueness, leased dispatcher with fencing and reconciliation, verified status mapping, private expiring/revocable status links, kill switch, review + authority screen. **Mock provider only**; the live adapter refuses to send until DB or a partner authorizes a channel. |
| Optional lookup | bahnhoftafel.de archive lookup (server-side, only recorded arrivals), shown only when `BT_SCHLUESSEL` is set. |

## Architecture

```
src/lib/rules/        Pure rules engine db-domestic-single-v1 + acceptance fixtures (no I/O)
src/lib/copy/         All German strings (de.ts) and money formatting
src/lib/routes/       Official links, EU mail details, route selection
src/lib/eu-form/      Pinned EU form template (SHA-256) and local PDF prefill
src/lib/lookup/       bahnhoftafel.de adapter
src/lib/pipeline/     DB access (pg / PGlite), migrations, claims, dispatcher, providers, demo data
src/lib/config/env.ts Runtime configuration and feature flags (server only)
src/components/       Calculator, result and handoff, pipeline demo and status UI
src/app/              Pages and API routes (Next.js App Router)
scripts/              migrate, worker, check-links, check-release, Cloudflare wrapper
tests/e2e/            Playwright browser tests
```

Key decisions:

- **Rules first, integer money.** The engine follows the reference decision order and computes in hundredths of a cent with a single half-up rounding. An exact amount below 4,00 € that would round to 4,00 € goes to official review. Deadlines never reject; journeys older than 12 months go to review.
- **Passenger input stays in the browser.** The calculator makes no network request. Nothing is written to URLs, storage, cookies, logs or analytics. The only exception is the optional lookup (train number and date).
- **No duplicate submissions.** Repeat clicks, concurrent workers, lost responses and expired leases are covered by tests. An uncertain send is reconciled with the provider before any resend.
- **Configuration at runtime.** Every page renders per request, so Cloudflare variables decide features without a rebuild. The Cloudflare wrapper strips local `.env` values from the bundle.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run check` | Typecheck, lint, unit tests |
| `npm run test:e2e` | Browser tests (production build, in-memory database) |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run worker` | Local dispatcher loop (optional) |
| `npm run check:links` | Verify official links and the EU mail address |
| `npm run check:release` | Release gate (operator details, production flags) |
| `npm run preview` | Build for Cloudflare and run locally in workerd (reads `.dev.vars`) |
| `npm run deploy` | Build and deploy to Cloudflare Workers |

## Configuration

See [.env.example](.env.example). All values are server-side.

| Variable | Default | Meaning |
| --- | --- | --- |
| `SITE_ENV` | — | `production` allows indexing; anything else is noindex |
| `SITE_URL` | `http://localhost:3000` | Canonical origin |
| `DATABASE_URL` | — | `postgresql://…` or `pglite:./.data/pglite` / `pglite:memory` |
| `DEMO_MODE` | `false` | Enables `/demo/einreichen` and status pages (synthetic data) |
| `SUBMISSION_ENABLED` | `true` | Kill switch for dispatch and new submissions |
| `DISPATCH_SECRET` | — | Bearer secret for `POST /api/internal/dispatch` |
| `BT_SCHLUESSEL` | — | bahnhoftafel.de key for the optional lookup |
| `ANALYTICS_ENABLED` | `false` | Aggregate daily event counts (needs `DATABASE_URL` and legal sign-off) |

## Relation to the earlier version on `main`

The first version on `main` (single-file worker "BahnRefund") was replaced on this branch by the Next.js build the roadmap specifies. Kept: the visual style, the delay-lookup idea and its tests (ported to TypeScript), security headers. Changed: the calculator now follows the reference fixtures (the old float maths treated 15,99 € at 60 minutes as payable; return tickets and passes now get their official route). Dropped: ticket upload without OCR, the home-made claim draft (replaced by the official EU form) and the share card.

Not legal advice. DB checks and decides every claim.
