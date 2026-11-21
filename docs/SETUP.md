# BahnRefund: setup, local test and deployment

This is the checklist for the person running and deploying the project. Commands are for a terminal in the repository folder (PowerShell, Git Bash or WSL).

## 1. What you need to connect

| Thing | Needed for | Required? |
| --- | --- | --- |
| Nothing | Calculator, DB handoff, EU form + prefill, legal pages | — |
| Postgres database (Neon recommended) | Claims service and demo **on Cloudflare** | Yes for the claims service in production. Locally a built-in database (PGlite) is used automatically. |
| `DATA_ENCRYPTION_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET` (you generate them) | Claims service and back office | Yes for the claims service. Already generated in your `.env.local`. |
| Anthropic API key | Agent reads tickets and DB replies | Recommended. Without it, tickets are not read and DB replies wait for you in the back office. |
| Resend account + DNS records for bahnrefund.com | Emails to DB and passengers, DB replies | Yes for real emails. Without it, emails are only stored and shown in the back office. |
| Business bank account (IBAN) | DB pays here; payouts go out from here | Yes before going live |
| Cloudflare account (where the domain is) | Hosting | Yes, for deployment |
| bahnhoftafel.de API key | Optional "Verspätung nachschlagen" button and the agent's delay check | No |

There are **no API keys required** to run or deploy the public calculator. The claims service runs locally without any external key (sandbox: nothing is sent anywhere). Section 7 explains each key.

## 2. Run it locally

Requirements: Node.js 22.12 or newer (`node --version`), Git.

```sh
git fetch origin
git checkout train-refund-pipeline
npm install
cp .env.example .env.local        # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000.

`.env.local` from the example already enables the submission demo with a local database in `./.data` (created on first use). Delete the `.data` folder to start with an empty database.

### Things to try

| Try | Expected |
| --- | --- |
| Einfache Fahrt, angekommen, 80,00 €, 87 Min., Ja/Nein/Nein/Nein | **20,00 €**, "80,00 € Fahrpreis × 25 % bei 87 Minuten …", DB button |
| Same with 130 Min. | 40,00 € (50 %) |
| 59 Min. | "Keine Standard-Entschädigung" + link to other rights |
| 15,96 € and 60 Min. | "Betrag unter der Mindestgrenze", 3,99 € |
| 15,99 € and 60 Min. | "Bitte direkt von der DB prüfen lassen" (rounding edge) |
| Fahrkarte: Deutschlandticket | Official route shown immediately, no further questions |
| Reiseverlauf: noch unterwegs | Travel help link, come back after arrival |
| Fahrpreis `29,901` or delay `-5` | Error summary at the top, field errors, values kept |
| Result → "Digital als Gast" | Button points to DB order search (bahn.de/buchung/meine-reisen) |
| Result → "Alternative: EU-Formular …" → "Vorausgefülltes Formular herunterladen" | Official EU PDF with your journey fields filled in, still editable |
| Result → "Demo: Einreichung über uns ausprobieren" | Review page → tick authority → "Antrag verbindlich einreichen" → status page goes to "Eingereicht" → simulate Genehmigen/Auszahlen |
| Demo with "Antwort geht verloren, Antrag war nicht angekommen" | Status shows "Wird abgeglichen", then "Eingereicht" exactly once |

### Automated checks

```sh
npm run check            # typecheck + lint + unit tests (rules, fixtures, PDF prefill, pipeline)
npx playwright install chromium   # once
npm run test:e2e         # browser tests (builds the app first, takes a few minutes)
npm run check:links      # all official DB/EU links reachable, EU mail address still published
```

## 3. Before going public

1. **Operator details.** Fill every `[[BITTE AUSFÜLLEN: …]]` in `src/config/site.ts` (name, address, e-mail, responsible person). They feed the Impressum, Datenschutz, Kontakt and the footer. Placeholders are highlighted on the pages until you do.
2. **Name and domain.** The product name is `SITE.name` in the same file (default "BahnRefund"). Change it there if you use another name.
3. **Legal review.** Have the Impressum and Datenschutz texts checked. They are drafts, not legal advice. The analytics counters stay off until the legal basis is confirmed.
4. **Release check.**
   ```sh
   SITE_ENV=production SITE_URL=https://bahnrefund.com DEMO_MODE=false npm run check:release
   ```
   (PowerShell: `$env:SITE_ENV="production"; $env:SITE_URL="https://bahnrefund.com"; $env:DEMO_MODE="false"; npm run check:release`)

## 4. Database for the deployed demo (Neon)

Only needed if the submission demo should run on Cloudflare (hackathon demo). The public calculator needs no database.

1. Create a free account at https://neon.tech and a project. Region: **AWS Europe Central 1 (Frankfurt)**.
2. Dashboard → **Connect** → copy the connection string. Use the **pooled** connection (host contains `-pooler`). It looks like
   `postgresql://user:password@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`
3. Create the tables once:
   ```sh
   # PowerShell: $env:DATABASE_URL="postgresql://…"; npm run db:migrate
   DATABASE_URL="postgresql://…" npm run db:migrate
   ```
4. Optional, to test against Neon locally: put the same `DATABASE_URL` in `.env.local` instead of the `pglite:` line.

## 5. Optional: bahnhoftafel.de delay lookup

1. Open https://developer.bahnhoftafel.de/portal and sign in with Discord (account at least 30 days old).
2. Create an app. The key starts with `bt_`.
3. Locally: `BT_SCHLUESSEL=bt_…` in `.env.local`, restart `npm run dev`. The lookup appears under the delay field.
4. Their terms do not state whether commercial use is allowed. Ask them before any paid version. Archive data for long-distance trains starts in October 2026.

## 6. Deploy to Cloudflare Workers

### 6.1 One-time

```sh
npx wrangler login
```

### 6.2 Build and deploy

```sh
npm run deploy
```

This builds the Next.js app with OpenNext, removes any local `.env` values from the bundle, and deploys the Worker `bahnrefund`. The first deploy prints the address, e.g. `https://bahnrefund.<your-subdomain>.workers.dev`.

> **Windows note.** The OpenNext bundling step creates symbolic links. On Windows without Developer Mode it stops with `EPERM: operation not permitted, symlink … node_modules\pg`. This was reproduced on the development machine. Pick one:
>
> 1. **Enable Developer Mode** (Windows Settings → System → For developers → Developer Mode: On), open a new terminal, run `npm run deploy` again. Simplest.
> 2. **WSL**: `wsl --install -d Ubuntu`, clone the repo inside Ubuntu, install Node 22 there and run `npm install && npm run deploy`.
> 3. **Cloudflare builds from Git**: dashboard → Workers & Pages → Create → Import a repository, select the repo and branch, build command `npm run cf:build`, deploy command `npx wrangler deploy --keep-vars`. That uses Cloudflare's build service, not GitHub Actions.
>
> `npm run dev`, `npm run build`, `npm start` and all tests work on Windows without any of this.

### 6.3 Variables and secrets

Set these on the Worker: dashboard → **Workers & Pages → bahnrefund → Settings → Variables and Secrets**, or with the CLI.

| Name | Type | Hackathon demo (workers.dev) | Public site (your domain) |
| --- | --- | --- | --- |
| `SITE_ENV` | variable | `staging` | `production` |
| `SITE_URL` | variable | `https://bahnrefund.<sub>.workers.dev` | `https://bahnrefund.com` |
| `DEMO_MODE` | variable | `true` | `false` |
| `SUBMISSION_ENABLED` | variable | `true` | `true` (kill switch: `false`) |
| `ANALYTICS_ENABLED` | variable | `false` | `false` until legal sign-off |
| `DATABASE_URL` | **secret** | Neon connection string | only if demo/analytics are on |
| `DISPATCH_SECRET` | **secret** | long random string | long random string |
| `BT_SCHLUESSEL` | **secret** | optional | optional |

CLI equivalents (each prompts for the value):

```sh
npx wrangler secret put DATABASE_URL
npx wrangler secret put DISPATCH_SECRET
npx wrangler secret put SITE_ENV
npx wrangler secret put SITE_URL
npx wrangler secret put DEMO_MODE
```

Secrets and dashboard variables survive later deploys (`--keep-vars`). Changing them creates a new version automatically.

Generate a `DISPATCH_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

### 6.4 Custom domain (domain already on Cloudflare)

Dashboard → **Workers & Pages → bahnrefund → Settings → Domains & Routes → Add → Custom domain** → enter `bahnrefund.com` (and `www.bahnrefund.com` if wanted). DNS record and TLS certificate are created automatically. Then set `SITE_URL` to `https://bahnrefund.com`.

Keep the `workers.dev` address with `SITE_ENV=staging` out of search: it already sends `noindex` and a blocking `robots.txt` whenever `SITE_ENV` is not `production`. To disable it completely: Settings → Domains & Routes → workers.dev → Disable.

### 6.5 After each deploy

1. `https://<host>/api/health` → `{"ok":true,"rulesVersion":"db-domestic-single-v1","features":{…}}`. Check the feature flags match what you set.
2. Walk through one eligible journey to the DB button and one Deutschlandticket case.
3. If the demo is on: submit one synthetic claim and watch it reach "Eingereicht".

### 6.6 Rollback, uptime, limits

- **Rollback**: dashboard → Deployments → previous version → Rollback, or `npx wrangler rollback`.
- **Uptime check**: point any monitor (Cloudflare Health Checks, UptimeRobot) at `/api/health`. It contains no form values.
- **Rate limiting**: the API has small per-instance limits. For hard limits add a Cloudflare WAF rate-limiting rule on `/api/*`.
- **Logs**: dashboard → Worker → Logs. Pipeline logs contain only ids, states and codes, never passenger data.

### 6.7 Optional: background dispatch

Not needed: claims are dispatched right after submission and whenever the status page refreshes. If you later want a scheduled sweep, `POST /api/internal/dispatch` with `Authorization: Bearer <DISPATCH_SECRET>` runs one pass; a Cloudflare Cron Trigger could call it. That is not set up, because it adds recurring automation.

## 7. Claims service: we file for the passenger

### 7.1 How it works

1. On an eligible result the passenger sees **"Antrag über uns stellen"** with the split (e.g. 20,00 € → 4,00 € commission → 16,00 € for them). Filing with DB themselves for free stays available underneath.
2. **/einreichen**: ticket upload (the agent reads it and prefills), journey, name / address / email / IBAN, review, one consent checkbox (terms + authorisation + privacy).
3. The passenger gets a confirmation email and a private status page.
4. The **agent** reads the ticket again, compares it with the answers (date, fare, booking number, name, ticket type) and, if a key is set, checks the delay in the train archive. Anything odd → **needs review** in the back office, nothing is sent.
5. Otherwise it fills the **complete official EU form** (passenger, journey, claim type, *our* account for the payment, us as representative), creates the **authorisation PDF**, and emails both with the ticket to DB's published address. Every email is sent once (idempotency key).
6. DB's reply arrives at a per-claim address. The agent reads it: an approval from an authenticated DB domain moves the claim to *approved*; everything else goes to review.
7. **Money only moves when you act**: you see DB's transfer on your bank statement → *Record payment* in the back office → *Download SEPA file* → upload it in online banking → *Mark paid out*. The passenger is emailed at each step.

### 7.2 The safety switch

`LIVE_SUBMISSION=false` (default): **no email reaches DB or passengers**. With `SANDBOX_EMAIL` set, every email goes to that address instead, with the subject `[SANDBOX → real recipient] …`. Without it, emails are only stored and shown in the back office. Set it to `true` only after section 7.5.

### 7.3 Test it locally (no external keys needed)

1. `npm run dev`, open http://localhost:3000.
2. Calculate an eligible journey (80,00 €, 87 min, Ja/Nein/Nein/Nein) → **Antrag über uns stellen** → upload any PDF or photo → fill in → tick the box → **Auftrag erteilen**.
3. The status page shows the reference (BR-…) and moves to **"An die DB gesendet"** within seconds.
4. Open http://localhost:3000/admin and log in with `ADMIN_PASSWORD` from your `.env.local`. Open the claim: you see the decrypted data, the generated **EU form** and **authorisation PDF** (download them and check them), and the stored email to DB.
5. *Record payment received* `20,00` → **Payouts** → *Download SEPA file* → *Mark paid out*. The status page now says **Ausgezahlt**.

Add keys one at a time to `.env.local` (the dev server reloads it):

### 7.4 Keys and accounts

| Setting | Where to get it | What it unlocks |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | https://console.anthropic.com → API keys. Add a payment method; each ticket read costs a few cents. | The agent reads uploaded tickets (prefill + mismatch checks) and DB replies. |
| `RESEND_API_KEY` | https://resend.com → API keys (free tier: 3,000 emails/month, 100/day). | Real email delivery (still redirected while `LIVE_SUBMISSION=false`). |
| `SANDBOX_EMAIL` | Your own inbox. | See every email the system would send, with the real recipient in the subject. |
| Sending domain | Resend → Domains → Add `bahnrefund.com` → add the shown DKIM/SPF records in Cloudflare DNS. | Mail from `claims@bahnrefund.com` that is not spam. Set `EMAIL_FROM=BahnRefund <claims@bahnrefund.com>`. |
| `INBOUND_DOMAIN` | Resend → Receiving → add a subdomain such as `reply.bahnrefund.com` → add the shown MX record in Cloudflare DNS. | DB's replies come back to `c-<id>@reply.bahnrefund.com` and are matched to the claim. |
| `RESEND_WEBHOOK_SECRET` | Resend → Webhooks → endpoint `https://bahnrefund.com/api/inbound/email`, event `email.received` → copy the signing secret (`whsec_…`). | Replies are delivered to the app. Webhooks cannot reach localhost: test replies after deploying, or record DB's decision by hand in the back office. |
| `PAYOUT_IBAN`, `PAYOUT_BIC`, `PAYOUT_ACCOUNT_HOLDER` | Your business account. | Printed on the EU form for DB's payment; the debtor account in the SEPA file. |
| `FEE_BPS` | Your decision. `2000` = 20 %. | Shown to the passenger before consent; stored with each claim. |
| `DATA_ENCRYPTION_KEY` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` | Encrypts names, addresses, bank details and files. **If lost, stored data cannot be read.** Use a different key per environment and keep it in a password manager. |
| `ADMIN_PASSWORD`, `SESSION_SECRET` (32+ chars) | Generate them. | Back office login. |

For Cloudflare, set the same values as Worker variables/secrets (section 6.3); secrets: `DATA_ENCRYPTION_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PAYOUT_IBAN`, `DATABASE_URL`. The claims service needs a Postgres `DATABASE_URL` in production (`npm run db:migrate` creates the tables, including the new ones).

### 7.5 Before `LIVE_SUBMISSION=true`

These are not code questions; have a German lawyer confirm them:

- **Permission to collect for others**: filing third-party claims for a fee and receiving the money is usually a registered collection service (RDG § 10, "Inkassodienstleistung").
- **Holding passengers' money**: receiving and forwarding payouts may fall under payment-services rules (ZAG); a separate client account may be required.
- **DB's acceptance**: confirm DB pays a representative's account on an emailed EU form with a power of attorney (`docs/db-anfrage.md` asks exactly this).
- **Texts**: AGB, privacy notice, authorisation wording and withdrawal notice are drafts (`src/content/legal`, `src/lib/claims/documents.ts`).
- Fill the operator details in `src/config/site.ts`, then run `LIVE_SUBMISSION=true npm run check:release`.

## 8. In parallel

- Send the access inquiry in `docs/db-anfrage.md` to DB (Phase 0 / Phase 4 dependency).
- Recruit pilot testers with real delayed journeys and run the two-week pilot (roadmap § 3).
- The design work from the `train-refund-design` branch will be merged on top of this branch.
