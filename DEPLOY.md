# Deploy BahnRefund to production (checklist)

Status: **the code is finished and on `main`. It has not been deployed to the live site yet.** The steps below are everything that is left. Details and troubleshooting: [docs/SETUP.md](docs/SETUP.md) §6.

**Do not put API keys in git, in `.env.example`, in an issue or in chat.** They go to Cloudflare once (step 3) and stay there. The person who deploys needs access to the Cloudflare account, **not the keys**.

## What the deployer needs

- Access to the Cloudflare account that owns `bahnrefund.com`.
- Node 22.13 or newer and this repository on `main`.
- **Windows:** Developer Mode on (Settings → System → For developers). Without it the build stops with `EPERM … symlink`. Mac, Linux and WSL need nothing.
- The Anthropic key and the Resend key (only for step 3, typed once into the terminal).
- Probably the Cloudflare **Workers Paid** plan (about $5/month): building the PDF attachment takes around 120 ms of CPU, and the free plan allows far less per request. If the first test shows error 1102 or timeouts, upgrade.

## Steps

```sh
git checkout main && git pull
npm install
```

1. **Operator details.** Replace every `[[BITTE AUSFÜLLEN: …]]` in `src/config/site.ts` (legal name, address, email, responsible person). They appear in the Impressum, which German law requires. Commit and push.
2. **Resend.** resend.com → Domains → add `bahnrefund.com` → add the DKIM/SPF records it shows in Cloudflare DNS → wait until it says *verified*. The sender is `info@bahnrefund.com` (set in `wrangler.jsonc`). The API key only needs *Sending access*.
3. **Keys, once, from your terminal** (Wrangler asks for the value; paste it):
   ```sh
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret list        # must show both names
   ```
4. **Check.**
   ```sh
   npm run check:release           # must end with "Release checks passed."
   ```
5. **Deploy.**
   ```sh
   npm run deploy
   ```
   This builds the app, creates the D1 database `bahnrefund` if it does not exist, and publishes the Worker to `bahnrefund.com` and `www.bahnrefund.com`. If Wrangler says it cannot create the database, run `npx wrangler d1 create bahnrefund`, put the printed `database_id` into the `d1_databases` entry in `wrangler.jsonc`, and deploy again.
6. **Create the tables** (once):
   ```sh
   npm run d1:migrate
   ```
7. **Test it on a phone.**
   - `https://bahnrefund.com/api/health` shows `"photoReading":true`, `"claimEmail":true`, `"emailSending":true`, `"emailLive":true`, `"analytics":true`, `"indexable":true`.
   - Upload a real ticket screenshot: the instant result appears. Pick a delay, enter **your own** email address at the end, press the send button.
   - The email arrives (check spam), the attached PDF opens with the journey filled in and the personal fields empty.
   - `npm run stats:prod` shows the visit and your address.

## If something is wrong

| Symptom | Likely cause |
| --- | --- |
| No upload box on the page | `ANTHROPIC_API_KEY` secret missing (step 3) |
| "Der E-Mail-Versand ist hier nicht eingerichtet" | D1 tables missing (step 6) or `DB_BACKEND` not deployed |
| Send button says it failed, nothing arrives | Resend domain not verified, or `RESEND_API_KEY` missing |
| Error 1102 / timeout when sending | Workers free plan CPU limit: switch to Workers Paid |
| Wrong or old version | `npx wrangler rollback`, then redeploy |

To undo a deploy: `npx wrangler rollback`.
