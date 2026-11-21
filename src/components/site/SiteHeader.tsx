import Link from "next/link";
import { SITE } from "@/config/site";
import { nav } from "@/lib/copy/de";

/** Temporary inline logo; the design layer replaces it with src/components/brand/Logo. */
function LogoMark() {
  return (
    <svg className="site-logo-mark" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="32" height="32" rx="10" fill="currentColor" />
      <path d="M12 11h12v10a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3V11Z" fill="none" stroke="#fff" strokeWidth="1.5" />
      <path d="M12 16h12M15 24l-2 3m8-3 2 3" stroke="#fff" strokeWidth="1.5" />
      <circle cx="15.5" cy="20.5" r="1" fill="#fff" />
      <circle cx="20.5" cy="20.5" r="1" fill="#fff" />
    </svg>
  );
}

export function SiteHeader({ showNav = true }: { showNav?: boolean }) {
  return (
    <header className="site-header">
      <div className="wrap site-header-inner">
        <Link className="site-logo" href="/" aria-label={`${SITE.name}, ${nav.homeLabel}`}>
          <LogoMark />
          <span className="site-logo-text">{SITE.name}</span>
        </Link>
        {showNav ? (
          <nav className="site-nav" aria-label="Hauptnavigation">
            <Link href="/#so-funktionierts">{nav.how}</Link>
            <Link href="/#fragen">{nav.faq}</Link>
            <Link className="site-nav-cta" href="/#rechner">
              {nav.check}
            </Link>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
