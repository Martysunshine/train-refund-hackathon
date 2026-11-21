/**
 * Structured pipeline log. Only allowlisted, non-personal fields are written:
 * identifiers, states, codes and counts. Payloads and passenger data never appear.
 */
interface LogFields {
  claimId?: string;
  from?: string | null;
  to?: string;
  code?: string;
  count?: number;
  provider?: string;
}

const ALLOWED: (keyof LogFields)[] = ["claimId", "from", "to", "code", "count", "provider"];

export function pipelineLog(event: string, fields: LogFields = {}): void {
  if (process.env.PIPELINE_LOG === "off") return;
  const safe: Record<string, unknown> = { evt: event };
  for (const key of ALLOWED) if (fields[key] !== undefined) safe[key] = fields[key];
  console.info(JSON.stringify(safe));
}

/** Safe error identifier: SQLSTATE / errno code or the error class name, never the message. */
export function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_]{1,20}$/.test(code)) return code;
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string") return name.slice(0, 40);
  }
  return "unknown";
}
