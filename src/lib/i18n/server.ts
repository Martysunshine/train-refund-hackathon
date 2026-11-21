import { cookies } from "next/headers";
import { type Copy, copyFor } from "@/lib/copy";
import { DEFAULT_LOCALE, isLocale, type Locale, LOCALE_COOKIE } from "./locales";

/** The visitor's chosen language (server components and route handlers). */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Dictionary for the visitor's language (server components). */
export async function getCopy(): Promise<Copy> {
  return copyFor(await getLocale());
}
