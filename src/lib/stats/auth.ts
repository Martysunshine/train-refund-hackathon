/**
 * HTTP Basic Auth for the stats page. Any username, one shared password (STATS_PASSWORD).
 * The page shows aggregate numbers only, never an email address, so a shared password is enough.
 */

/** The password from an Authorization header, or null when it is missing or malformed. */
export function basicPassword(header: string | null): string | null {
  if (!header) return null;
  const match = /^Basic\s+([A-Za-z0-9+/=]+)\s*$/i.exec(header);
  if (!match) return null;
  let decoded: string;
  try {
    decoded = new TextDecoder().decode(Uint8Array.from(atob(match[1]!), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
  const colon = decoded.indexOf(":");
  return colon === -1 ? null : decoded.slice(colon + 1);
}

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** True when the header carries the expected password. Constant time; false when none is set. */
export async function isAuthorised(header: string | null, expected: string | undefined): Promise<boolean> {
  const given = basicPassword(header);
  if (!expected || given === null) return false;
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}
