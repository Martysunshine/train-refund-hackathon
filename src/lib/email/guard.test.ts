import { beforeEach, describe, expect, it } from "vitest";
import { createMailer } from "./guard";
import { EmailAccountError, type EmailTransport, EmailUncertainError, type OutboundEmail } from "./transport";

let sent: OutboundEmail[];

function capture(): EmailTransport {
  return {
    name: "resend",
    async send(message) {
      sent.push(message);
      return { providerMessageId: `re_${sent.length}` };
    },
  };
}

const mailer = (cfg: { live: boolean; sandboxEmail?: string }) =>
  createMailer({ ...cfg, resendApiKey: "x" }, { resend: capture() });

const message: OutboundEmail = { to: "reisende@example.com", from: "a@b.c", subject: "S", text: "T" };

beforeEach(() => {
  sent = [];
});

describe("email sandbox guard", () => {
  it("never delivers to the real recipient while live is off", async () => {
    const r = await mailer({ live: false, sandboxEmail: "sandbox@example.com" }).send(message, "k1");
    expect(r.sandboxed).toBe(true);
    expect(r.delivered).toBe(true);
    expect(sent[0]!.to).toBe("sandbox@example.com");
    expect(sent[0]!.subject).toContain("[SANDBOX → reisende@example.com]");
  });

  it("without a sandbox address, sends nothing", async () => {
    const r = await mailer({ live: false }).send(message, "k1");
    expect(r).toMatchObject({ delivered: false, sandboxed: true, transport: "log" });
    expect(sent).toHaveLength(0);
  });

  it("delivers to the real recipient only when live", async () => {
    const r = await mailer({ live: true, sandboxEmail: "sandbox@example.com" }).send(message, "k1");
    expect(r).toMatchObject({ delivered: true, sandboxed: false });
    expect(sent[0]!.to).toBe("reisende@example.com");
  });
});

describe("fallback to a second Resend account", () => {
  const failing = (error: Error): EmailTransport => ({
    name: "resend",
    async send() {
      throw error;
    },
  });
  const withFallback = (primary: EmailTransport) =>
    createMailer(
      { live: true, resendApiKey: "x", fallback: { resendApiKey: "y", from: "BahnRefund <info@mail.example.com>" } },
      { resend: primary, fallback: capture() },
    );

  it("sends through the second account with its own sender when the first hits its quota", async () => {
    const r = await withFallback(failing(new EmailAccountError("daily_quota_exceeded"))).send(message, "k1");
    expect(r).toMatchObject({ delivered: true, sandboxed: false });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "reisende@example.com", from: "BahnRefund <info@mail.example.com>" });
  });

  it("also falls back when the first account's key is refused", async () => {
    await withFallback(failing(new EmailAccountError("http_401"))).send(message, "k1");
    expect(sent).toHaveLength(1);
  });

  it("does not fall back when the first send may have gone out", async () => {
    await expect(withFallback(failing(new EmailUncertainError("http_500"))).send(message, "k1")).rejects.toThrow(
      EmailUncertainError,
    );
    expect(sent).toHaveLength(0);
  });

  it("without a second account, the account error reaches the caller", async () => {
    const m = createMailer({ live: true, resendApiKey: "x" }, { resend: failing(new EmailAccountError("http_403")) });
    await expect(m.send(message, "k1")).rejects.toThrow(EmailAccountError);
  });
});
