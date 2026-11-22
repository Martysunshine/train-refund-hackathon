import type { HourRow, Stats } from "./load";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number) => new Intl.NumberFormat("en-GB").format(n);

function berlinTime(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

function bars(rows: HourRow[], pick: (r: HourRow) => number, label: string): string {
  const max = Math.max(1, ...rows.map(pick));
  const cols = rows
    .map((r, i) => {
      const v = pick(r);
      const hh = r.hour.slice(11);
      const now = i === rows.length - 1;
      const h = v === 0 ? 0 : Math.max(4, Math.round((v / max) * 100));
      return `<div class="col${now ? " now" : ""}" title="${esc(`${hh}:00 · ${v} ${label}`)}">
        <span class="v">${v || ""}</span><span class="bar" style="height:${h}%"></span>
        <span class="h">${i % 3 === 0 || now ? esc(hh) : ""}</span></div>`;
    })
    .join("");
  return `<div class="chart" role="img" aria-label="${esc(label)} per hour, last 24 hours">${cols}</div>`;
}

/** The stats page as one self-contained HTML document. Aggregate numbers only. */
export function renderStatsPage(s: Stats): string {
  const t = s.totals;
  const card = (value: number, name: string, note: string) =>
    `<div class="card"><b>${fmt(value)}</b><span>${esc(name)}</span><small>${esc(note)}</small></div>`;
  // Days before launch are all zero: show the days with activity, and always today.
  const dayRows = s.days
    .filter((d, i) => i === 0 || d.visits + d.newUsers + d.claims > 0)
    .map(
      (d) =>
        `<tr><td>${esc(d.day)}</td><td>${fmt(d.visits)}</td><td>${fmt(d.newUsers)}</td><td>${fmt(d.claims)}</td></tr>`,
    )
    .join("");
  const since = s.hourlySince
    ? `Hourly visits are counted since ${esc(s.hourlySince)}:00.`
    : "Hourly visits are counted from now on.";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="refresh" content="60">
<title>BahnRefund · Live stats</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>
  :root { --ink:#111217; --muted:#6b6e76; --line:#e8e6e3; --bg:#f7f6f4; --red:#da0019; --soft:#f3c9cd; }
  * { box-sizing:border-box; margin:0; }
  body { font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--ink); background:var(--bg); }
  main { max-width: 960px; margin: 0 auto; padding: 40px 16px 64px; }
  header { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }
  .brand { display:flex; align-items:center; gap:10px; font-weight:700; font-size:20px; text-decoration:none; color:inherit; }
  .brand img { width:32px; height:32px; } .brand span { color:var(--red); }
  h1 { margin-top:28px; font-size:clamp(32px, 6vw, 48px); letter-spacing:-0.035em; line-height:1.05; }
  .live { display:inline-flex; align-items:center; gap:8px; color:var(--muted); font-size:14px; }
  .live::before { content:""; width:8px; height:8px; border-radius:50%; background:#1a9b55; box-shadow:0 0 0 4px #1a9b5522; }
  .cards { margin-top:28px; display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:20px; padding:20px; display:flex; flex-direction:column; gap:4px; }
  .card b { font-size:40px; letter-spacing:-0.03em; line-height:1; }
  .card span { font-weight:600; margin-top:6px; } .card small { color:var(--muted); font-size:13px; }
  .card.hi { background:var(--red); border-color:var(--red); color:#fff; } .card.hi small { color:#ffd9dc; }
  section { margin-top:20px; background:#fff; border:1px solid var(--line); border-radius:20px; padding:24px 20px 16px; }
  h2 { font-size:20px; letter-spacing:-0.02em; } h2 + p { color:var(--muted); font-size:14px; margin-top:4px; }
  .chart { margin-top:20px; height:200px; display:grid; grid-template-columns:repeat(24, 1fr); gap:4px; align-items:end; }
  .col { height:100%; display:grid; grid-template-rows:18px 1fr 18px; align-items:end; justify-items:center; }
  .bar { width:100%; max-width:26px; background:var(--soft); border-radius:6px 6px 2px 2px; align-self:end; min-height:0; }
  .col.now .bar { background:var(--red); }
  .v { font-size:12px; font-weight:600; } .h { font-size:11px; color:var(--muted); }
  table { width:100%; border-collapse:collapse; margin-top:14px; font-size:15px; font-variant-numeric:tabular-nums; }
  th, td { text-align:right; padding:9px 4px; border-bottom:1px solid var(--line); } th:first-child, td:first-child { text-align:left; }
  th { font-size:13px; color:var(--muted); font-weight:600; } tr:last-child td { border-bottom:0; }
  footer { margin-top:20px; color:var(--muted); font-size:13px; line-height:1.6; }
  @media (max-width: 560px) { .v { font-size:9px; } .card b { font-size:32px; } }
</style></head>
<body><main>
<header>
  <a class="brand" href="/"><img src="/icon.svg" alt=""><b>Bahn<span>Refund</span></b></a>
  <span class="live">Live · updated ${esc(berlinTime(s.generatedAt))} Berlin time</span>
</header>
<h1>Live stats</h1>
<div class="cards">
  ${card(t.users, "Users", `${fmt(t.usersToday)} new today`).replace('class="card"', 'class="card hi"')}
  ${card(t.visits, "Visits", `${fmt(t.visitsToday)} today`)}
  ${card(t.claims, "Claims sent", "Ready-to-send claims emailed")}
</div>
<section>
  <h2>New users per hour</h2><p>Last 24 hours, Berlin time. The red bar is the current hour.</p>
  ${bars(s.hours, (r) => r.newUsers, "new users")}
</section>
<section>
  <h2>Visits per hour</h2><p>Last 24 hours, Berlin time. ${since}</p>
  ${bars(s.hours, (r) => r.visits, "visits")}
</section>
<section>
  <h2>By day</h2><p>Last 14 days, days without activity left out.</p>
  <table><thead><tr><th>Day</th><th>Visits</th><th>New users</th><th>Claims sent</th></tr></thead><tbody>${dayRows}</tbody></table>
</section>
<footer>Users are the email addresses that asked for a ready-to-send claim. Visits count page loads, not people: we use no cookies and store no identifiers. This page refreshes every minute and shows totals only.</footer>
</main></body></html>`;
}
