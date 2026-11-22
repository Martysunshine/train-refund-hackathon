# BahnRefund: manual for deploying and running it

For whoever deploys and operates the site. Longer reference: [docs/SETUP.md](docs/SETUP.md). Product overview: [README.md](README.md). Code overview: [docs/TECHNICAL.md](docs/TECHNICAL.md).

## 1. What it is, in one minute

A free tool for passengers whose DB train was late. They upload a screenshot or photo of their ticket (or type the journey in), see on the page how much compensation they should get, and then enter their email address and press **"Erstattungsantrag an meine E-Mail senden"**. We email them a ready-to-forward claim and the official EU form with the journey filled in. **They send it to Deutsche Bahn themselves** (to `EUAntragFGR@deutschebahn.com`, the address DB publishes for the EU form).

We do not file anything, never touch the money, take no commission and never see name, address or bank details (the passenger types those into the PDF). We store only: the email address of someone who asked for a claim, and daily visit counts.

## 2. State today

| | |
| --- | --- |
| Code | Finished and on `main`. Unit tests (232) and browser tests (138) pass. |
| Deployed to bahnrefund.com | **No.** The steps in section 4 are what is left. |
| Tested against real Cloudflare | **No.** Built and tested locally only. Section 8 lists what to watch on the first live run. |
| Tested with real tickets | **No.** There was no Anthropic key during development; the browser tests mock the ticket reader. |
| Privacy notice | A draft. A German lawyer should review it before real traffic. |

## 3. The one rule about secrets

**No API key in git, ever:** not in `.env.example`, not in a commit, not in an issue or chat. Anthropic and Resend revoke keys that appear on GitHub, and git history keeps them forever.

- A `.env` file is **never deployed**. `.env.local` only configures a developer's own machine (and is git-ignored).
- Production settings come from two places: the non-secret ones are in `wrangler.jsonc` (`vars`) and deploy with the code; the **two secrets are stored on Cloudflare** with `npx wrangler secret put` and stay there across deploys.
- So the person who deploys needs access to the **Cloudflare account**, not the keys. Whoever owns the keys types them once into Wrangler (step 3 below).
- `.env.production.example` lists every production setting by name with no secrets in it.

## 4. Deploy: the checklist

Needs: Cloudflare access to the account that owns `bahnrefund.com`, Node 22.13+, and **on Windows Developer Mode on** (Settings → System → For developers; otherwise the build stops with `EPERM … symlink`; Mac, Linux and WSL need nothing). Plan for the Cloudflare **Workers Paid plan (about $5/month)**: building the PDF attachment took roughly 120 ms of CPU locally, and the free plan allows far less per request.

```sh
git checkout main && git pull
npm install
```

1. **Operator details.** Replace every `[[BITTE AUSFÜLLEN: …]]` in `src/config/site.ts` (legal name, address, email, responsible person). They fill the Impressum, which German law requires. Commit and push. `npm run check:release` fails until this is done.
2. **Resend.** resend.com → Domains → add `bahnrefund.com` → add the DKIM/SPF records it shows in Cloudflare DNS → wait for *verified*. The sender is `info@bahnrefund.com` (`EMAIL_FROM` in `wrangler.jsonc`). The API key only needs *Sending access*.
3. **Keys, once** (Wrangler asks for each value; paste it):
   ```sh
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret list        # must show both names
   ```
4. **Check:** `npm run check:release` must end with "Release checks passed." (It reads the production settings from `wrangler.jsonc`.)
5. **Deploy:** `npm run deploy`. This builds with OpenNext, creates the D1 database `bahnrefund` if it does not exist, and publishes the Worker to `bahnrefund.com` and `www.bahnrefund.com`.
   - If Wrangler cannot create the database: `npx wrangler d1 create bahnrefund`, put the printed `database_id` into the `d1_databases` entry in `wrangler.jsonc`, commit, deploy again.
   - If a build fails halfway, delete the `.open-next` folder before retrying (it can hold local values and must never be deployed).
6. **Create the tables** (once): `npm run d1:migrate`
7. **Test on a phone** (do not skip):
   - `https://bahnrefund.com/api/health` shows `"photoReading":true`, `"claimEmail":true`, `"emailSending":true`, `"emailLive":true`, `"analytics":true`, `"indexable":true`.
   - Upload a real ticket screenshot: the ticket details and the amounts per delay band appear. Pick a band.
   - Enter **your own** email address, tick the confirmation, press the send button.
   - The email arrives (check spam). The attached PDF opens with the journey filled in and name/address/bank empty. Forward the email to yourself and check the attachment survives.
   - `npm run stats:prod` shows the visit and your address.

## 5. Running it

| Task | How |
| --- | --- |
| See visits and stored addresses | `npm run stats:prod` (add `--days 90`; `npx tsx scripts/stats.ts --d1 --export` prints the addresses as CSV) |
| Watch live logs | `npx wrangler tail` |
| Roll back a bad deploy | `npx wrangler rollback` |
| Change a non-secret setting | Edit `vars` in `wrangler.jsonc`, then `npm run deploy` |
| Rotate or replace a key | `npx wrangler secret put ANTHROPIC_API_KEY` (or `RESEND_API_KEY`) again; takes effect immediately |
| Delete one person's address (privacy request) | `npx wrangler d1 execute DB --remote --command "DELETE FROM contacts WHERE email = 'name@example.com'"` |
| Add a database table or column | New file `migrations/d1/0002_name.sql`, then `npm run d1:migrate`. Mirror it in `src/lib/db/migrations.ts` for local runs and tests. |
| Take the site's email offline | Set `EMAIL_LIVE` to `"false"` in `wrangler.jsonc` and deploy: the claim is still calculated but nothing is sent |

Addresses are deleted automatically 24 months after the last request (checked whenever a claim email is sent). The number is `RETENTION_MONTHS` in `src/lib/db/contacts.ts` and is stated in the privacy notice; change both together.

## 6. How it works (so you can find things)

- **Page:** `src/app/page.tsx` renders `src/components/flow/ClaimFlow.tsx`: an upload box (`UploadBox.tsx`: drop, click or paste a screenshot) above the by-hand form (`src/components/calculator/`). A photo goes to `POST /api/ticket/read`, where Claude reads it into fields (nothing is stored). `QuickResult.tsx` shows the amount per delay band, because a ticket does not show how late the train was.
- **Money rules:** `src/lib/rules/` is pure code with no I/O: 25 % of the fare from 60 minutes' delay, 50 % from 120; return tickets on half the price; nothing under €4; Deutschlandticket and season tickets show DB's flat amounts. **The AI only reads the ticket; every euro amount comes from these rules.** Source: DB's "rechtliche Regelungen" page.
- **Claim email:** `POST /api/claim-email` (`src/lib/claim-email/`). The server re-runs the rules on the submitted facts and refuses anything that is not an eligible estimate; it never accepts an amount from the browser. It builds the German claim text and the pre-filled EU form PDF (`src/lib/eu-form/`), and sends one email through Resend (`src/lib/email/`).
- **Protection against abuse:** one claim email per address every 2 minutes and 5 a day (database), a per-IP limit keyed on Cloudflare's header, a hidden honeypot field, and only cleaned journey fields can enter an email.
- **Database:** `src/lib/db/`. Production: Cloudflare D1 (`DB_BACKEND=d1`, binding `DB`). Local and tests: PGlite. The same SQL runs on both, and the tests run it on both.
- **Visit counts:** a `visit` event per page load, stored as a daily total (`funnel_counts`), no identifiers. (An earlier Cloudflare Web Analytics beacon was replaced by this.)
- **Languages:** German and English, all text in `src/lib/copy/`.

## 7. Working on it locally

```sh
cp .env.example .env.local     # PowerShell: Copy-Item .env.example .env.local
npm run dev                    # http://localhost:3000
npm run check                  # type-check, lint, unit tests
npm run test:e2e               # browser tests (builds the app; needs no keys or network services)
```

- No key is needed for the by-hand form. To try the upload box without an Anthropic key, put `TICKET_READER=demo` in `.env.local`: any upload then returns sample data and the page says so. It is ignored on the live site. With `ANTHROPIC_API_KEY` set, real tickets are read.
- Emails stay in sandbox locally (nothing reaches anyone). Set `RESEND_API_KEY` and `SANDBOX_EMAIL=you@…` to receive the real email in your own inbox.
- **Windows:** run tests from a path that starts with an upper-case drive letter (`C:\…`). From `c:\…` the unit test runner fails to start.

## 8. If something is wrong

| Symptom | Likely cause |
| --- | --- |
| No upload box on the page | `ANTHROPIC_API_KEY` secret missing (step 3) |
| "Der E-Mail-Versand ist hier nicht eingerichtet" | D1 tables missing (step 6) or `DB_BACKEND` not deployed |
| Send button fails, nothing arrives | Resend domain not verified, or `RESEND_API_KEY` missing; check `npx wrangler tail` |
| Error 1102 or a timeout when sending | The free Workers plan's CPU limit while building the PDF: switch to Workers Paid |
| `EPERM … symlink` during the build | Windows Developer Mode is off |
| Wrangler cannot create the database | Create it by hand (step 5) |
| The email arrives but looks wrong | Open the attached PDF; the preview text on the page uses the same composer (`src/lib/claim-email/compose.ts`) |
| A bad release is live | `npx wrangler rollback` |

**Unverified until the first live run** (nobody has run these on real Cloudflare yet): D1 creation on deploy, the `d1:migrate` commands, the PDF's CPU use, the quality and speed of real ticket reads, and Resend delivery from `bahnrefund.com`. Watch these first.

## 9. Open items

- Lawyer review of the privacy notice (`src/content/legal/datenschutz.*`) and the Impressum.
- Flights, the Deutschlandticket "delay wallet" and other ticket types are not supported: those tickets show DB's flat amounts and the official route only.
- DB lists no email address for compensation claims other than the EU-form route used here, and it recommends its online claim; the email therefore also points to DB's online claim as an alternative.
