/** Shared request guards for route handlers. */

/** Reject cross-origin browser requests to state-changing or proxying endpoints. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  // With Referrer-Policy: no-referrer, browsers send "Origin: null" on plain form posts.
  // Accept that only when the browser itself marks the request as same-origin.
  if (origin === "null") return site === "same-origin";
  if (!origin) {
    // Non-browser clients (curl, server-to-server) send no Origin; Sec-Fetch-Site covers modern browsers.
    return site === null || site === "same-origin" || site === "none";
  }
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return host !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Per-IP limit for routes that cost money or send mail. Keyed only on cf-connecting-ip, which
 * Cloudflare sets and clients cannot forge. Without it (local runs, tests) the IP limit is
 * skipped and the route's own limits (e.g. per email address in the database) still apply.
 * x-forwarded-for is not used here: a client can send any value and dodge the limit.
 */
export function withinIpLimit(allow: (key: string) => boolean, request: Request): boolean {
  const ip = request.headers.get("cf-connecting-ip");
  return ip === null || allow(ip);
}

/** Best-effort client key for in-memory rate limiting. Never logged or stored. */
export function clientKey(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/**
 * Small per-isolate fixed-window limiter. On Workers each isolate has its own window,
 * so this is a soft guard; configure Cloudflare rate limiting rules for hard limits.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function allow(key: string, now = Date.now()): boolean {
    if (hits.size > 5_000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

export async function readJson(request: Request, maxBytes = 16_384): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("payload too large");
  return JSON.parse(text) as unknown;
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
