# BahnRefund: setup, local test and deployment

This is the checklist for the person running and deploying the project. Commands are for a terminal in the repository folder (PowerShell, Git Bash or WSL).

## 1. What you need to connect

| Thing | Needed for | Required? |
| --- | --- | --- |
| Nothing | By-hand calculator, DB links, EU form download, legal pages | — |
| Anthropic API key | The ticket photo button | Needed for the photo path. Without it only "Enter it yourself" is shown. |
| Cloudflare D1 database | Email addresses, the send limit, visit counts | Yes in production. Free, created by the first deploy, no key. Locally a built-in database (PGlite) is used automatically. |
| Resend account, `bahnrefund.com` verified as sending domain | Sending the claim email | Yes for real emails. Without it nothing is sent. |
| Cloudflare account (where the domain is) | Hosting | Yes, for deployment |
| bahnhoftafel.de API key | Optional "Verspätung nachschlagen" button | No |

There is **no bank account, no payout and no back office**. The passenger sends the claim to DB themselves.

## 2. Run it locally

Requirements: Node.js 22.12 or newer (`node --version`), Git.

```sh
git fetch origin
git checkout train-refund-pipeline
npm install
cp .env.example .env.local        # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000. The example file uses a local database in `./.data` (created on first use; delete the folder to start empty). Emails stay in sandbox: put your own address in `SANDBOX_EMAIL` and set `RESEND_API_KEY` to see the real email in your inbox, with the intended recipient in the subject.

> **Windows:** run tests and `npm run check` from a terminal whose path starts with an upper-case drive letter (`C:\…`). From `c:\…` the unit test runner fails with "Vitest failed to find the runner".

### Things to try

| Try | Expected |
| --- | --- |
| First screen | Two buttons, no email field |
| Enter it yourself → Einfache Fahrt, angekommen, 80,00 €, 87 Min., Ja/Nein/Nein/Nein | **20,00 €**, "80,00 € Fahrpreis × 25 % bei 87 Minuten …", the claim preview, the email field and button below |
| Same with 130 Min. | 40,00 € (50 %) |
| Hin- und Rückfahrt, 120,00 €, 95 Min. | **15,00 €** (25 % of half the price) |
| 59 Min. | "Keine Standard-Entschädigung", no email button |
| 15,96 € and 60 Min. | "Betrag unter der Mindestgrenze", 3,99 € |
| 15,99 € and 60 Min. | "Bitte direkt von der DB prüfen lassen" (rounding edge) |
| Fahrkarte: Deutschlandticket | DB's flat amount (1,50 € per delay) and the official route, immediately |
| Reiseverlauf: noch unterwegs | Travel help link, come back after arrival |
| Fahrpreis `29,901` or delay `-5` | Error summary at the top, field errors, values kept |
| Result → email field empty → button | "Gib eine gültige E-Mail-Adresse ein", nothing is sent |
| Result → valid address → button (sandbox) | "Testbetrieb: …", or the email in your sandbox inbox with the PDF attached |
| Photo button → a ticket photo (needs `ANTHROPIC_API_KEY`) | What was read, the amount per delay band, one tap for the full result |
| Result → "Andere Wege …" | DB online claim by booking channel, and the EU form download with prefill |

### Automated checks

```sh
npm run check            # typecheck + lint + unit tests (rules, return tickets, photo mapping, claim email, database)
npx playwright install chromium   # once
npm run test:e2e         # browser tests (builds the app first, takes a few minutes; no external service)
npm run check:links      # all official DB/EU links reachable, EU mail address still published
```

## 3. Before going public

1. **Operator details.** Fill every `[[BITTE AUSFÜLLEN: …]]` in `src/config/site.ts` (name, address, e-mail, responsible person). They feed the Impressum, Datenschutz, Kontakt and the footer.
2. **Legal review.** Have the Impressum and Datenschutz texts checked. They are drafts, not legal advice. The privacy notice states 24 months retention for email addresses (`RETENTION_MONTHS` in `src/lib/db/contacts.ts`); change both together.
3. **Release check.**
   ```sh
   SITE_ENV=production SITE_URL=https://bahnrefund.com EMAIL_LIVE=true npm run check:release
   ```
   (PowerShell: `$env:SITE_ENV="production"; $env:SITE_URL="https://bahnrefund.com"; $env:EMAIL_LIVE="true"; npm run check:release`.) The database comes from `wrangler.jsonc`; the check also wants `RESEND_API_KEY` and `ANTHROPIC_API_KEY` in your environment or `.env.local` (the real values live on Cloudflare).

## 4. Database (Cloudflare D1)

Production stores two small tables in Cloudflare D1, bound to the Worker as `DB` (see `wrangler.jsonc`). There is no connection string and no secret; no extra account is needed.

1. The first `npm run deploy` creates the database `bahnrefund` from the binding in `wrangler.jsonc`. If Wrangler asks, accept creating it. If your Wrangler version does not create it on deploy, run `npx wrangler d1 create bahnrefund` once and put the printed `database_id` into the `d1_databases` entry in `wrangler.jsonc`.
2. Create the tables (once, and again after any new file in `migrations/d1`):
   ```sh
   npm run d1:migrate
   ```
3. What is stored: `contacts` (email address, language, time, send counters) and `funnel_counts` (daily numbers). Nothing else. Read it with `npm run stats:prod`.

Locally nothing changes: `.env.local` points `DATABASE_URL` at a built-in PGlite database. The same queries run on both engines, and the tests run them on both.

## 5. Optional: bahnhoftafel.de delay lookup

1. Open https://developer.bahnhoftafel.de/portal and sign in with Discord (account at least 30 days old).
2. Create an app. The key starts with `bt_`.
3. Locally: `BT_SCHLUESSEL=bt_…` in `.env.local`, restart `npm run dev`. The lookup appears under the delay field.
4. Their terms do not state whether commercial use is allowed. Ask them before any paid version.

## 6. Deploy to Cloudflare Workers

### 6.1 One-time

```sh
npx wrangler login
```

### 6.2 Build and deploy

```sh
npm run deploy
```

This builds the Next.js app with OpenNext, removes any local `.env` values from the bundle, and deploys the Worker `bahnrefund` (routes `bahnrefund.com` and `www.bahnrefund.com` are in `wrangler.jsonc`).

> **Windows note.** The OpenNext bundling step creates symbolic links. On Windows without Developer Mode it stops with `EPERM: operation not permitted, symlink … node_modules\pg`. Pick one:
>
> 1. **Enable Developer Mode** (Windows Settings → System → For developers → Developer Mode: On), open a new terminal, run `npm run deploy` again. Simplest.
> 2. **WSL**: `wsl --install -d Ubuntu`, clone the repo inside Ubuntu, install Node 22 there and run `npm install && npm run deploy`.
> 3. **Cloudflare builds from Git**: dashboard → Workers & Pages → Create → Import a repository, select the repo and branch, build command `npm run cf:build`, deploy command `npx wrangler deploy --keep-vars`. That uses Cloudflare's build service, not GitHub Actions.
>
> If a build fails, delete the leftover `.open-next` folder before trying again: it can hold local values from the failed run and must never be deployed.

### 6.3 Settings and keys: how they reach production

A `.env` file is never deployed. It only configures your own machine. Production gets its settings from Cloudflare:

| What | Where it lives | How it gets there |
| --- | --- | --- |
| Non-secret settings (`SITE_ENV`, `SITE_URL`, `ANALYTICS_ENABLED`, `EMAIL_LIVE`, `EMAIL_FROM`, `DB_BACKEND`) | `wrangler.jsonc` → `vars` | Deployed with the code by `npm run deploy`. Nothing to set by hand. |
| `ANTHROPIC_API_KEY`, `RESEND_API_KEY` | Cloudflare secrets | Once, from a terminal: `npx wrangler secret put ANTHROPIC_API_KEY`, then `npx wrangler secret put RESEND_API_KEY`. Wrangler prompts for the value (paste it) and sends it straight to Cloudflare. |
| `BT_SCHLUESSEL` (optional) | Cloudflare secret | `npx wrangler secret put BT_SCHLUESSEL` |
| `RESEND_FALLBACK_API_KEY` (optional) | Cloudflare secret | `npx wrangler secret put RESEND_FALLBACK_API_KEY`. A key from a second Resend account where `mail.bahnrefund.com` is verified. Used only when the first account hits its daily quota or refuses the key; the sender is `EMAIL_FROM_FALLBACK` in `wrangler.jsonc`. |
| The database | D1 binding `DB` | Section 4. No secret. |

The secrets stay on Cloudflare and survive every later deploy (`--keep-vars`), so whoever deploys next (Sean) needs **Cloudflare access, not the keys**. `.env.production.example` lists everything for reference. **Never commit a real key**, not even into `.env.example`: git history keeps it forever, and Anthropic and Resend revoke keys that show up on GitHub.

To check what is set: `npx wrangler secret list` (names only).

**Sending domain:** Resend → Domains → add `bahnrefund.com` → add the shown DKIM/SPF records in Cloudflare DNS → wait until Resend shows "verified". The Resend key needs only "Sending access".

### 6.4 Custom domain (domain already on Cloudflare)

The routes in `wrangler.jsonc` attach `bahnrefund.com` and `www.bahnrefund.com` to the Worker on deploy (DNS record and certificate are created automatically). Keep a `workers.dev` address with `SITE_ENV=staging` out of search: it sends `noindex` and a blocking `robots.txt` whenever `SITE_ENV` is not `production`.

### 6.5 After each deploy

1. `https://<host>/api/health` → `{"ok":true,"rulesVersion":"db-domestic-v2","features":{…}}`. All of `photoReading`, `claimEmail`, `emailSending`, `emailLive`, `analytics` must be `true` and `indexable` must be `true`.
2. Phone: one photo run and one by-hand run. Request the claim to your own address. Open the email, check the attached PDF (journey filled in, personal fields empty) and forward it to yourself to confirm the attachment survives.
3. `npm run stats:prod` shows the visit and your address.

### 6.6 Rollback, uptime, limits

- **Rollback**: dashboard → Deployments → previous version → Rollback, or `npx wrangler rollback`.
- **Uptime check**: point any monitor at `/api/health`. It contains no form values and no secrets.
- **Rate limiting**: the API has small per-instance limits plus a per-address limit in the database (one claim email per address every two minutes, five a day). For hard per-IP limits add a Cloudflare WAF rate-limiting rule on `/api/*`.
- **Cost**: each ticket photo read is one Claude request; the per-IP limit keeps it bounded. Watch usage in the Anthropic console.

### 6.7 Old claim tables (only if you ever used the earlier version)

An earlier version stored claims in Postgres tables (`claims`, `outbox`, `claim_events`, `mock_provider_receipts`, `claim_files`, `claim_messages`, `settlements`). A fresh D1 database never had them, so there is nothing to drop in production. If you still have such a Postgres database, count what is in it before deleting anything (stored personal data is unreadable without the old `DATA_ENCRYPTION_KEY`), then `DROP TABLE settlements, claim_messages, claim_files, claim_events, outbox, mock_provider_receipts, claims;`.

After the new site is live, delete Worker secrets from that version if they exist (`npx wrangler secret list`, then `npx wrangler secret delete NAME`): `DISPATCH_SECRET`, `DATA_ENCRYPTION_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PAYOUT_IBAN`, `PAYOUT_BIC`, `PAYOUT_ACCOUNT_HOLDER`, `RESEND_WEBHOOK_SECRET`, `FEE_BPS`, `INBOUND_DOMAIN`, `DEMO_MODE`, `SUBMISSION_ENABLED`, `AGENT_INTAKE`, `LIVE_SUBMISSION`, `DB_CLAIMS_EMAIL`, `DATABASE_URL`. Remove the Resend inbound webhook and its MX record, if you created them.
