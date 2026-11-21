/**
 * Back-office session: one shared operator password (ADMIN_PASSWORD) and an HMAC-signed,
 * expiring, HttpOnly cookie (SESSION_SECRET). Use requireAdmin() in every admin page and
 * route handler; it never trusts anything else from the request.
 */
import { cookies } from "next/headers";
import { readEnv } from "@/lib/config/env";
import { sha256 } from "@/lib/pipeline/crypto";
import { signSession, timingSafeEqual, verifySession } from "@/lib/security/crypto";

export const ADMIN_COOKIE = "br_admin";
const SESSION_HOURS = 12;

export function adminConfigured(): boolean {
  const env = readEnv();
  return Boolean(env.ADMIN_PASSWORD && env.SESSION_SECRET && env.SESSION_SECRET.length >= 32);
}

export async function isAdmin(): Promise<boolean> {
  const env = readEnv();
  if (!adminConfigured() || !env.SESSION_SECRET) return false;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return verifySession(env.SESSION_SECRET, token, Date.now());
}

/** Check a submitted password in constant time (compares hashes of equal length). */
export async function passwordMatches(candidate: string): Promise<boolean> {
  const expected = readEnv().ADMIN_PASSWORD;
  if (!expected) return false;
  return timingSafeEqual(await sha256(candidate), await sha256(expected));
}

export async function createSessionCookieValue(): Promise<{ value: string; maxAge: number }> {
  const secret = readEnv().SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET missing");
  const maxAge = SESSION_HOURS * 3600;
  return { value: await signSession(secret, Date.now() + maxAge * 1000), maxAge };
}
