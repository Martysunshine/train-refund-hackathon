import { beforeEach, describe, expect, it } from "vitest";
import { createMailer } from "./guard";
import type { EmailTransport, OutboundEmail } from "./transport";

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
