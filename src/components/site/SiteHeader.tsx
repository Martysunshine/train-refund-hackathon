import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { SITE } from "@/config/site";
import { nav } from "@/lib/copy/de";

export function SiteHeader({ showNav = true }: { showNav?: boolean }) {
  return (
    <header className="site-header">
      <div className="wrap site-header-inner">
        <Link className="site-logo" href="/" aria-label={`${SITE.name}, ${nav.homeLabel}`}>
          <LogoMark className="site-logo-mark" />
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
