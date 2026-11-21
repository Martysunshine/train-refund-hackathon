/** Uploaded ticket files: accepted types and size, checked on the server by their first bytes. */

export const ACCEPTED_TICKET_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type TicketMediaType = (typeof ACCEPTED_TICKET_TYPES)[number];
export const MAX_TICKET_BYTES = 5 * 1024 * 1024;

/** Identify the file by its first bytes; the browser-supplied type is not trusted. */
export function sniffTicketType(bytes: Uint8Array): TicketMediaType | null {
  const b = bytes;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((n, i) => b[i] === n)) return "image/png";
  if (
    String.fromCharCode(...b.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.subarray(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}
