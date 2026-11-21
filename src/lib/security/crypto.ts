/**
 * Encryption at rest for passenger data and files (AES-256-GCM, Web Crypto: works in
 * Node 22 and Cloudflare Workers), and HMAC signing for admin sessions.
 *
 * DATA_ENCRYPTION_KEY: 32 random bytes, base64. Generate with
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
 * Losing the key makes stored passenger data unreadable. Keep it in a password manager.
 */
const VERSION = "v1";

function toB64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromB64(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function importKey(base64Key: string): Promise<CryptoKey> {
  let key = keyCache.get(base64Key);
  if (!key) {
    const raw = fromB64(base64Key);
    if (raw.length !== 32) throw new Error("DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
    key = crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
    keyCache.set(base64Key, key);
  }
  return key;
}

export async function encryptBytes(base64Key: string, plain: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(base64Key), plain as BufferSource);
  return `${VERSION}:${toB64(iv)}:${toB64(new Uint8Array(cipher))}`;
}

export async function decryptBytes(base64Key: string, sealed: string): Promise<Uint8Array> {
  const [version, iv, data] = sealed.split(":");
  if (version !== VERSION || !iv || !data) throw new Error("Unsupported ciphertext");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(iv) as BufferSource },
    await importKey(base64Key),
    fromB64(data) as BufferSource,
  );
  return new Uint8Array(plain);
}

export async function encryptJson(base64Key: string, value: unknown): Promise<string> {
  return encryptBytes(base64Key, new TextEncoder().encode(JSON.stringify(value)));
}

export async function decryptJson<T>(base64Key: string, sealed: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await decryptBytes(base64Key, sealed))) as T;
}

// ---------- HMAC ----------

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
}

export async function hmacSha256(key: CryptoKey | string, data: string | Uint8Array): Promise<Uint8Array> {
  const k = typeof key === "string" ? await hmacKey(key) : key;
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, bytes as BufferSource));
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  return toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export { fromB64 as base64Decode, toB64 as base64Encode };

/** Signed, expiring token "<expiresAtMs>.<signature>" for the admin session cookie. */
export async function signSession(secret: string, expiresAtMs: number): Promise<string> {
  const payload = `admin.${expiresAtMs}`;
  return `${expiresAtMs}.${base64UrlEncode(await hmacSha256(secret, payload))}`;
}

export async function verifySession(secret: string, token: string | undefined, nowMs: number): Promise<boolean> {
  if (!token) return false;
  const [expires, signature] = token.split(".");
  const expiresAt = Number(expires);
  if (!signature || !Number.isFinite(expiresAt) || expiresAt <= nowMs) return false;
  const expected = base64UrlEncode(await hmacSha256(secret, `admin.${expiresAt}`));
  return timingSafeEqual(expected, signature);
}
