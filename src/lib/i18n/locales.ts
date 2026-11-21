/** Supported interface languages. German is the default (trainrefund.md § 1). */
export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";

/**
 * Cookie holding the language the visitor chose with the switch. It stores only "de"
 * or "en", no identifier; it is set only on an explicit click (functionality the
 * visitor requested, § 25 Abs. 2 Nr. 2 TDDDG).
 */
export const LOCALE_COOKIE = "lang";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
