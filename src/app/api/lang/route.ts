import { NextResponse } from "next/server";
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/lib/i18n/locales";

export const dynamic = "force-dynamic";

/** No-JavaScript fallback for the language switch: set the cookie and go back to the page. */
export function GET(request: Request) {
  const url = new URL(request.url);
  const set = url.searchParams.get("set");
  const next = url.searchParams.get("next") ?? "/";
  // Only same-site paths: no open redirect.
  const target = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
  const response = NextResponse.redirect(new URL(target, url.origin), 303);
  if (isLocale(set)) {
    response.cookies.set(LOCALE_COOKIE, set, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
  }
  return response;
}
