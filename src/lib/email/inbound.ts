/**
 * Inbound email via Resend: Svix-signed webhook with metadata only, then the body and
 * attachments are fetched from the Received Emails API.
 * Docs: resend.com/docs/dashboard/receiving, docs.svix.com/receiving/verifying-payloads/how-manual
 */
import { base64Decode, base64Encode, hmacSha256, timingSafeEqual } from "@/lib/security/crypto";

const TOLERANCE_SECONDS = 5 * 60;

/** Verify a Svix signature over the raw body. Secret format: "whsec_<base64>". */
export async function verifySvixSignature(args: {
  secret: string;
  id: string | null;
  timestamp: string | null;
  signatureHeader: string | null;
  rawBody: string;
  nowMs: number;
}): Promise<boolean> {
  const { secret, id, timestamp, signatureHeader, rawBody, nowMs } = args;
  if (!id || !timestamp || !signatureHeader) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowMs / 1000 - ts) > TOLERANCE_SECONDS) return false;
  const keyBytes = base64Decode(secret.startsWith("whsec_") ? secret.slice(6) : secret);
  const key = await crypto.subtle.importKey("raw", keyBytes as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const expected = base64Encode(await hmacSha256(key, `${id}.${timestamp}.${rawBody}`));
  return signatureHeader
    .split(" ")
    .map((part) => part.split(",")[1] ?? "")
    .some((candidate) => timingSafeEqual(candidate, expected));
}

export interface InboundAttachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
}

export interface InboundEmail {
  providerMessageId: string;
  from: string;
  to: string[];
  subject: string;
  text: string;
  attachments: InboundAttachment[];
  /** DMARC or DKIM passed according to the receiving provider. */
  authenticated: boolean;
}

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

interface ReceivedEmailResponse {
  id: string;
  from: string;
  to: string[];
  subject?: string;
  text?: string | null;
  html?: string | null;
  authentication?: Record<string, unknown> | null;
}

/** Accepts "pass" or { result: "pass" } shapes for dmarc / dkim. */
function passed(value: unknown): boolean {
  if (typeof value === "string") return value.toLowerCase() === "pass";
  if (Array.isArray(value)) return value.some(passed);
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    return passed(v.result ?? v.status ?? v.verdict);
  }
  return false;
}

function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Fetch the full email (text body + attachments) for a webhook's email_id. */
export async function fetchReceivedEmail(apiKey: string, emailId: string, fetchImpl: typeof fetch = fetch): Promise<InboundEmail> {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(emailId)) throw new Error("Invalid email id");
  const headers = { Authorization: `Bearer ${apiKey}` };
  const res = await fetchImpl(`https://api.resend.com/emails/receiving/${emailId}`, {
    headers,
    signal: AbortSignal.timeout(15_000),
    redirect: "manual",
  });
  if (!res.ok) throw new Error(`Received email fetch failed: ${res.status}`);
  const email = (await res.json()) as ReceivedEmailResponse;

  const attachments: InboundAttachment[] = [];
  const listRes = await fetchImpl(`https://api.resend.com/emails/receiving/${emailId}/attachments`, {
    headers,
    signal: AbortSignal.timeout(15_000),
    redirect: "manual",
  });
  if (listRes.ok) {
    const list = (await listRes.json()) as {
      data?: { filename?: string; content_type?: string; size?: number; download_url?: string }[];
    };
    for (const a of (list.data ?? []).slice(0, MAX_ATTACHMENTS)) {
      if (!a.download_url || (a.size ?? 0) > MAX_ATTACHMENT_BYTES) continue;
      const fileRes = await fetchImpl(a.download_url, { signal: AbortSignal.timeout(20_000), redirect: "follow" });
      if (!fileRes.ok) continue;
      const content = new Uint8Array(await fileRes.arrayBuffer());
      if (content.byteLength > MAX_ATTACHMENT_BYTES) continue;
      attachments.push({
        filename: (a.filename ?? "attachment").slice(0, 120),
        contentType: a.content_type ?? "application/octet-stream",
        content,
      });
    }
  }

  return {
    providerMessageId: email.id,
    from: email.from,
    to: email.to ?? [],
    subject: email.subject ?? "",
    text: (email.text ?? (email.html ? htmlToText(email.html) : "")).slice(0, 50_000),
    attachments,
    authenticated: passed(email.authentication?.dmarc) || passed(email.authentication?.dkim),
  };
}

/** Extract the bare address from "Name <a@b.c>". */
export function bareAddress(value: string): string {
  const match = /<([^>]+)>/.exec(value);
  return (match?.[1] ?? value).trim().toLowerCase();
}

/** Mail from DB's own domains may update a claim automatically; anything else goes to review. */
export function isTrustedDbSender(from: string): boolean {
  const domain = bareAddress(from).split("@")[1] ?? "";
  return ["deutschebahn.com", "bahn.de", "db.de"].some((d) => domain === d || domain.endsWith(`.${d}`));
}
