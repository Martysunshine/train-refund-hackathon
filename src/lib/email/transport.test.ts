import { describe, expect, it } from "vitest";
import { EmailAccountError, EmailRejectedError, EmailUncertainError, resendTransport } from "./transport";

const message = { to: "reisende@example.com", from: "a@b.c", subject: "S", text: "T" };
const replying = (status: number, body: unknown) =>
  resendTransport("key", async () => new Response(JSON.stringify(body), { status }));

describe("Resend transport errors", () => {
  it("a used-up daily or monthly quota is an account error (nothing was sent)", async () => {
    for (const name of ["daily_quota_exceeded", "monthly_quota_exceeded"]) {
      await expect(replying(429, { name, message: "quota" }).send(message, "k")).rejects.toThrow(EmailAccountError);
    }
  });

  it("the per-second rate limit stays uncertain", async () => {
    await expect(replying(429, { name: "rate_limit_exceeded" }).send(message, "k")).rejects.toThrow(EmailUncertainError);
  });

  it("a refused key or unverified domain is an account error", async () => {
    await expect(replying(401, { name: "missing_api_key" }).send(message, "k")).rejects.toThrow(EmailAccountError);
    await expect(replying(403, { name: "validation_error" }).send(message, "k")).rejects.toThrow(EmailAccountError);
  });

  it("an invalid message is rejected, but not an account error", async () => {
    const error = await replying(422, { name: "validation_error" })
      .send(message, "k")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EmailRejectedError);
    expect(error).not.toBeInstanceOf(EmailAccountError);
  });

  it("an account error counts as rejected, so the reservation is released", () => {
    expect(new EmailAccountError("http_401")).toBeInstanceOf(EmailRejectedError);
  });
});
