import type { Locale } from "@/lib/i18n/locales";
import * as de from "./de";
import * as en from "./en";

/** The full dictionary shape. English must match German key for key (checked by the compiler). */
export type Copy = typeof de;

const english: Copy = en;

export const COPY: Record<Locale, Copy> = { de, en: english };

export function copyFor(locale: Locale): Copy {
  return COPY[locale];
}
