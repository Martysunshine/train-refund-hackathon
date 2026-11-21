import { describe, expect, it } from "vitest";
import { base64Decode, base64Encode } from "@/lib/encoding/base64";
import { sniffTicketType } from "./file";

const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(16).fill(0)]);

describe("sniffTicketType", () => {
  it("recognises PDF, JPEG, PNG and WebP by their first bytes", () => {
    expect(sniffTicketType(new TextEncoder().encode("%PDF-1.7 ..."))).toBe("application/pdf");
    expect(sniffTicketType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffTicketType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffTicketType(new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WEBPVP8 "))).toBe("image/webp");
  });

  it("rejects anything else, whatever the browser claims", () => {
    expect(sniffTicketType(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(sniffTicketType(bytes(0x47, 0x49, 0x46, 0x38))).toBeNull(); // GIF
    expect(sniffTicketType(new Uint8Array(0))).toBeNull();
  });
});

describe("base64", () => {
  it("round-trips bytes, including large inputs", () => {
    const big = new Uint8Array(200_000).map((_, i) => i % 251);
    expect(base64Decode(base64Encode(big))).toEqual(big);
    expect(base64Encode(new TextEncoder().encode("Fahrgastrechte"))).toBe("RmFocmdhc3RyZWNodGU=");
  });
});
