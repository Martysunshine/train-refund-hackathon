"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCopy, useLocale } from "@/lib/i18n/client";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALES, type Locale } from "@/lib/i18n/locales";

/** Persist the chosen language (only "de" or "en"; set on explicit click). */
function writeLocaleCookie(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

/**
 * DE | EN switch in the header. With JavaScript it sets the language cookie and
 * re-renders in place, so anything already typed into the calculator stays.
 * Without JavaScript the link goes through /api/lang, which sets the cookie and redirects back.
 */
export function LanguageSwitch() {
  const locale = useLocale();
  const { chrome } = useCopy();
  const router = useRouter();
  const pathname = usePathname() || "/";

  function choose(event: React.MouseEvent<HTMLAnchorElement>, next: Locale) {
    event.preventDefault();
    if (next === locale) return;
    writeLocaleCookie(next);
    router.refresh();
  }

  return (
    <div className="lang-switch" role="group" aria-label={chrome.language.label}>
      {LOCALES.map((l) => (
        <a
          key={l}
          href={`/api/lang?set=${l}&next=${encodeURIComponent(pathname)}`}
          lang={l}
          hrefLang={l}
          className={`lang-switch-option${l === locale ? " lang-switch-option--active" : ""}`}
          aria-current={l === locale ? "true" : undefined}
          onClick={(e) => choose(e, l)}
        >
          <span aria-hidden="true">{chrome.language.options[l]}</span>
          <span className="visually-hidden">{chrome.language.names[l]}</span>
        </a>
      ))}
    </div>
  );
}
