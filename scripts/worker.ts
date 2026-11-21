/**
 * Local dispatcher loop for the demo pipeline.
 *   npm run worker
 * Not required: claims are also dispatched right after submission and whenever the
 * status page refreshes. Useful to watch the outbox drain or to run several workers
 * against Postgres to see that leasing prevents duplicate sends.
 */
import { withDb } from "../src/lib/pipeline/db";
import { runDispatch } from "../src/lib/pipeline/dispatcher";
import { providerRegistry, workerId } from "../src/lib/pipeline/service";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
if (url.startsWith("pglite:") && url !== "pglite:memory") {
  console.error("PGlite files allow only one process. Stop `npm run dev` first, or use Postgres for a separate worker.");
}

const id = workerId();
const sendingEnabled = process.env.SUBMISSION_ENABLED !== "false";
const intervalMs = Number(process.env.WORKER_INTERVAL_MS ?? 2000);
let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
});

console.log(`Worker ${id} started (sending ${sendingEnabled ? "enabled" : "paused by kill switch"}). Ctrl+C to stop.`);
while (!stopping) {
  try {
    const report = await withDb(url, (db) =>
      runDispatch(db, providerRegistry(db), { now: () => new Date(), workerId: id, sendingEnabled }),
    );
    if (report.sent + report.reconciled + report.expired + report.synced > 0) console.log(JSON.stringify(report));
  } catch (error) {
    console.error("Dispatch pass failed:", error instanceof Error ? error.message : "unknown error");
  }
  await new Promise((r) => setTimeout(r, intervalMs));
}
console.log("Worker stopped.");
process.exit(0);
