# BahnRefund: setup, local test and deployment

This is the checklist for the person running and deploying the project. Commands are for a terminal in the repository folder (PowerShell, Git Bash or WSL).

## 1. What you need to connect

| Thing | Needed for | Required? |
| --- | --- | --- |
| Nothing | By-hand calculator, DB links, EU form download, legal pages | — |
| Anthropic API key | The ticket photo button | Needed for the photo path. Without it only "Enter it yourself" is shown. |
| Postgres database (Neon recommended) | Email addresses, the send limit, visit counts | Yes in production. Locally a built-in database (PGlite) is used automatically. |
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
   (PowerShell: `$env:SITE_ENV="production"; $env:SITE_URL="https://bahnrefund.com"; $env:EMAIL_LIVE="true"; npm run check:release`.) It also needs `DATABASE_URL`, `RESEND_API_KEY` and `ANTHROPIC_API_KEY` in the environment or `.env.local`.

## 4. Database (Neon)

1. Create a free account at https://neon.tech and a project. Region: **AWS Europe Central 1 (Frankfurt)**.
2. Dashboard → **Connect** → copy the connection string. Use the **pooled** connection (host contains `-pooler`):
   `postgresql://user:password@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`
3. Create the tables once, **before** deploying code that needs them:
   ```sh
   # PowerShell: $env:DATABASE_URL="postgresql://…"; npm run db:migrate
   DATABASE_URL="postgresql://…" npm run db:migrate
   ```
4. What is stored: the `contacts` table (email address, language, time, send counters) and `funnel_counts` (daily numbers). Nothing else. Read it with `npm run stats`.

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

### 6.3 Variables and secrets

Set these on the Worker: dashboard → **Workers & Pages → bahnrefund → Settings → Variables and Secrets**, or with the CLI.

| Name | Type | Value |
| --- | --- | --- |
| `SITE_ENV` | variable | `production` (use `staging` on a workers.dev test address) |
| `SITE_URL` | variable | `https://bahnrefund.com` |
| `ANALYTICS_ENABLED` | variable | `true` to count visits (the privacy notice then mentions it) |
| `EMAIL_LIVE` | variable | `true` once everything is verified; `false` keeps emails in sandbox |
| `EMAIL_FROM` | variable | `BahnRefund <antrag@bahnrefund.com>` (a verified Resend domain) |
| `DATABASE_URL` | **secret** | Neon connection string |
| `ANTHROPIC_API_KEY` | **secret** | from https://console.anthropic.com |
| `RESEND_API_KEY` | **secret** | from https://resend.com → API keys |
| `SANDBOX_EMAIL` | variable | your own address, only on staging |
| `BT_SCHLUESSEL` | **secret** | optional |

CLI (each prompts for the value):

```sh
npx wrangler secret put DATABASE_URL
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put SITE_ENV
npx wrangler secret put SITE_URL
npx wrangler secret put EMAIL_LIVE
```

Secrets and dashboard variables survive later deploys (`--keep-vars`). Changing them creates a new version automatically.

**Sending domain:** Resend → Domains → add `bahnrefund.com` → add the shown DKIM/SPF records in Cloudflare DNS → wait until Resend shows "verified".

### 6.4 Custom domain (domain already on Cloudflare)

The routes in `wrangler.jsonc` attach `bahnrefund.com` and `www.bahnrefund.com` to the Worker on deploy (DNS record and certificate are created automatically). Keep a `workers.dev` address with `SITE_ENV=staging` out of search: it sends `noindex` and a blocking `robots.txt` whenever `SITE_ENV` is not `production`.

### 6.5 After each deploy

1. `https://<host>/api/health` → `{"ok":true,"rulesVersion":"db-domestic-v2","features":{…}}`. Check `photoReading`, `claimEmail`, `emailSending`, `emailLive`, `analytics` match what you set.
2. Phone: one photo run and one by-hand run. Request the claim to your own address. Open the email, check the attached PDF (journey filled in, personal fields empty) and forward it to yourself to confirm the attachment survives.
3. `npm run stats` (with `DATABASE_URL` set) shows the visit and your address.

### 6.6 Rollback, uptime, limits

- **Rollback**: dashboard → Deployments → previous version → Rollback, or `npx wrangler rollback`.
- **Uptime check**: point any monitor at `/api/health`. It contains no form values and no secrets.
- **Rate limiting**: the API has small per-instance limits plus a per-address limit in the database (one claim email per address every two minutes, five a day). For hard per-IP limits add a Cloudflare WAF rate-limiting rule on `/api/*`.
- **Cost**: each ticket photo read is one Claude request; the per-IP limit keeps it bounded. Watch usage in the Anthropic console.

### 6.7 Dropping the old claim tables (manual)

An earlier version stored claims in `claims`, `outbox`, `claim_events`, `mock_provider_receipts`, `claim_files`, `claim_messages` and `settlements`. They are unused. Migrations 4 and 5 (new tables) are applied by `npm run db:migrate` and are safe. Dropping the old tables is deliberately **not** part of that: do it by hand, only on databases that held real data, after counting what is in them:

```sql
SELECT 'claims' AS t, count(*) FROM claims UNION ALL SELECT 'messages', count(*) FROM claim_messages;
```

If anything there is more than test data, export it first; stored personal data is unreadable without the old `DATA_ENCRYPTION_KEY`, so keep that key until you are done. Then:

```sql
DROP TABLE settlements, claim_messages, claim_files, claim_events, outbox, mock_provider_receipts, claims;
```

After the new site is live, also delete the unused Worker secrets (`npx wrangler secret list`, then `npx wrangler secret delete NAME` for each of `DISPATCH_SECRET`, `DATA_ENCRYPTION_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PAYOUT_IBAN`, `PAYOUT_BIC`, `PAYOUT_ACCOUNT_HOLDER`, `RESEND_WEBHOOK_SECRET`, `FEE_BPS`, `INBOUND_DOMAIN`, `DEMO_MODE`, `SUBMISSION_ENABLED`, `AGENT_INTAKE`, `LIVE_SUBMISSION`, `DB_CLAIMS_EMAIL`, if present) and remove the Resend inbound webhook and its MX record, if you created them.
