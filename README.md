# BahnRefund

A deployable, full-light-mode landing page and train-delay compensation MVP. Built from the latest text design recovered from the referenced chat. That chat returned no accessible product-concept attachment; no unseen attachment has been used or inferred.

## Run locally

Use Node.js 22.9+ (24 LTS recommended). There are no application dependencies.

```sh
cp .env.example .env.local
npm run dev
```

Open http://127.0.0.1:4317. You can leave the placeholder out and use manual entry without a key. To run on another port, set `PORT=4320` before `npm run dev`.

## Get the actual API key

Verified against the provider's documentation on 21 November 2026:

1. Open **https://developer.bahnhoftafel.de/portal** (also linked as “Schlüssel holen” from the homepage).
2. Sign in with Discord. Your Discord account must be at least **30 days old**; bot accounts cannot sign in.
3. If the portal only shows the Discord route, join the server through its “Zum Discord-Server” link, enter **`/portal`** in a channel, then open the private, short-lived, single-use link the bot returns and confirm **Anmelden**.
4. Create an app in the authenticated portal. Use **BahnRefund** as its name. The provider says creating an app immediately issues a key beginning **`bt_`**. The authenticated button label was not inspected; no key was created for you.
5. Paste the key in `.env.local`, replacing the example:

```dotenv
BT_SCHLUESSEL=bt_your_actual_key
```

Restart the local server after changing it. Alternatively set a shell variable for the same terminal before launching:

```sh
export BT_SCHLUESSEL='bt_your_actual_key'
npm run dev
```

Do not use `NEXT_PUBLIC_` or `VITE_` prefixes. Never put the key in client JavaScript, a URL, Git, or a chat message. `.env.local` is ignored. The server sends the key in an `Authorization: Bearer …` header to a fixed upstream host.

Provider sources: [portal](https://developer.bahnhoftafel.de/portal), [account requirements](https://developer.bahnhoftafel.de/docs/konto.html), [authentication quickstart](https://developer.bahnhoftafel.de/docs/), [train-run reference](https://developer.bahnhoftafel.de/docs/referenz/zuglaeufe.html).

The documented lookup is `GET /v1/trains/{train}/runs/{date}`. This MVP supports ICE, IC and EC train numbers and asks the user to select their arrival stop. Long-distance archive recording starts in **October 2026**. Missing records, timeouts, rejected keys and quota errors all preserve manual entry. A live authenticated archive lookup was verified on the Cloudflare deployment on 21 November 2026 (ICE 611, service date 20 November 2026). Missing recorded arrivals remain unavailable rather than being inferred.

## Deploy on Vercel

The included `api/index.js` adapts the same Worker to a Node.js function. `vercel.json` routes requests to it and explicitly builds only the function, so source files are not published as static assets. This uses Vercel's supported legacy `builds` configuration intentionally; do not combine it with a `functions` property.

1. Put this folder in your own Git repository and import it into Vercel, or run `npx vercel` from this folder and follow the account/project prompts.
2. Choose Node.js 24 in the project settings. Keep the included routing/build configuration; no framework or application dependency install is needed.
3. In **Project → Settings → Environment Variables**, add `BT_SCHLUESSEL` with the real key. Enable it for Production, and Preview if desired. Environment settings vary by account UI; use the project environment-variable screen.
4. Deploy or redeploy after saving the variable. With the CLI, use `npx vercel --prod` for production.
5. Open `/api/health`: expect `{"ok":true,"archiveConfigured":true,"ocr":false}`. `archiveConfigured` checks only presence, not whether the key is valid. Test a real archived journey from October 2026 onward and confirm the selected stop against your own evidence.

Vercel documentation: [Node.js runtime](https://vercel.com/docs/functions/runtimes/node-js), [deployment configuration](https://vercel.com/docs/project-configuration/vercel-json), [environment variables](https://vercel.com/docs/environment-variables).

The Vercel adapter has been exercised locally; a Vercel-hosted deployment was not created in your account. The Sites deployment uses the Worker directly.

## Cloudflare production deployment

The app is live at **https://bahnrefund.com** and **https://www.bahnrefund.com**, in the Cloudflare Worker named `bahnrefund`. The domain was confirmed Active on 21 November 2026. `wrangler.jsonc` declares both custom domains. `BT_SCHLUESSEL` is configured as an encrypted Worker secret and is not in Git.

This deployment uses Wrangler directly; automatic deployments from GitHub are **not configured**. After source changes, run `npm test` and `npx wrangler deploy` from this folder using an authorized Cloudflare account. A normal deploy preserves existing Worker secrets. The API uses manual redirect handling because Cloudflare Workers does not implement Fetch redirect mode `error`; non-success responses are handled without following redirects or forwarding credentials.

For a new Cloudflare deployment, set the key with:

```sh
npx wrangler secret put BT_SCHLUESSEL
npx wrangler deploy
```

Wrangler prompts for the key. `wrangler.jsonc` points at `worker/index.js`. To use Wrangler locally, store the secret in an ignored `.dev.vars` and run `npx wrangler dev`. This path is supplied as an alternative and has not been deployed to your Cloudflare account.

## Sites deployment

`.openai/hosting.json` retains the private Site identity created for this project. `npm run build` produces the self-contained `dist/server/index.js` Worker and manifest. The deployed MVP works without a key in manual mode. Configure `BT_SCHLUESSEL` as a **server runtime secret** for that Site and republish to enable the archive lookup. `.env.local` is for the included local server; uploading it is not how a hosted secret is configured. If you deploy a separate copy through Sites, register a new Site identity instead of overwriting this one.

## What works

- Responsive light landing page, local file chooser and drag-and-drop (PDF/JPEG/PNG/WebP, maximum 10 MB, basic signature check).
- Local image/PDF preview and editable journey fields. **OCR is not connected**: no fields are claimed to have been extracted.
- Manual arrival delay; server-only archive integration with editable stop selection. Recorded actual and scheduled timestamps are compared; a predicted delay alone is never represented as an observed arrival.
- Compensation estimate at 60/120 minute boundaries, half-fare basis for return tickets, rounding to cents and a €4 payout warning. Season/pass tickets and abandoned trips are routed to DB for separate assessment.
- Native share with copy fallback, WhatsApp link and downloadable PNG result card. Shared text/card omit passenger, route, travel date, booking code and original ticket.
- Downloadable German HTML claim draft with contact/payment blanks, escaped user content, and a print/save-as-PDF option. **This is not an official form, signed proof, guaranteed claim, or automatic submission.**
- Files/form details remain in page memory; reset/reload clears them. Lookup sends train/date to the server/provider. No database, browser storage or analytics.

## Calculation scope

Standard delay compensation for completed single-ticket journeys only: 25% at 60–119 minutes and 50% at 120+ minutes; below 60 minutes gives €0. The final destination of the **ticket**, including connections, determines the delay. Selecting a train stop is appropriate only if it represents that final arrival. The traveller must confirm the details. Under €4 is not paid. Certain extraordinary circumstances and prior knowledge of the delay can exclude compensation. Other rights, cancelled/abandoned trips, expenses, reservations and pass fares need separate assessment. DB currently states a 12-month filing period.

Source: [DB passenger rights](https://www.bahn.de/service/informationen-buchung/fahrgastrechte/rechtliche-regelungen), [DB compensation thresholds](https://www.bahn.de/faq/welche-entschaedigung-erhalte-ich-wenn-mein-zug-verspaetet-am-zielbahnhof-ankommt). These are estimates and general information, not legal advice.

## Validation

```sh
npm test
npm run build
npm run validate
```

Tests cover refund thresholds, rounding/payout minimum, return fares, invalid inputs, observed versus missing/cancelled arrival data, API authentication/error mappings, secret non-disclosure, route headers and client syntax. UI checks covered an image selection with explicit OCR placeholder, missing-key manual fallback, unsupported pass handling, a return-ticket result, claim/PNG downloads and a 390px mobile layout with no horizontal overflow.

Real-key lookup succeeded on the Cloudflare production deployment. Native OS sharing, WhatsApp delivery and external claim submission were not performed. Browser downloads were checked; the print/PDF action uses the user's browser print service and is not a server-generated PDF.

## Source guide

- `worker/index.js`: self-contained server, HTML/CSS and browser JS. `calculateRefund` is shared with the browser code; `normalizeRun` handles provider records.
- `api/index.js`: Vercel Node.js adapter.
- `scripts/dev.mjs`: local preview server.
- `scripts/build.sh`, `scripts/validate-artifact.mjs`: deterministic Sites package and validation.
- `test/app.test.mjs`: core/API checks.
- `.env.example`, `vercel.json`, `wrangler.jsonc`: deployment configuration.

The MVP uses no external fonts, trackers, packages or image assets. Source attribution is displayed in the footer and archive-lookup status. The provider's own archive recordings and underlying ÖBB/VBB timetable / DB InfraGO delay sources are identified; see its [data sources and licences](https://developer.bahnhoftafel.de/docs/datenquellen.html) and [terms](https://developer.bahnhoftafel.de/docs/nutzungsbedingungen.html).

For a public launch, supply the operator's real legal/contact/privacy information and configure host-side rate limits on `/api/runs` appropriate to your provider quota. The MVP currently relies on provider limits and host controls; it is not a multi-user claim-management platform.
