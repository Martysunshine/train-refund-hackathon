import { MAX_PER_DAY, MIN_GAP_MINUTES } from "@/lib/db/contacts";

/**
 * The email limits as the legal texts state them. Built from the constants the server enforces,
 * so the terms cannot drift from what the code does.
 */
export const RATE_LIMIT_TEXT = {
  de: `Zum Schutz vor Missbrauch erhält jede Adresse höchstens eine E-Mail alle ${MIN_GAP_MINUTES} Minuten und höchstens ${MAX_PER_DAY} pro Tag.`,
  en: `To prevent abuse, each address receives at most one email every ${MIN_GAP_MINUTES} minutes and at most ${MAX_PER_DAY} a day.`,
} as const;
