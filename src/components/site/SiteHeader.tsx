import Link from "next/link";
import { LogoMark, LogoWord } from "@/components/brand/Logo";
import { SITE } from "@/config/site";
import { getCopy } from "@/lib/i18n/server";
import { LanguageSwitch } from "./LanguageSwitch";

/** Logo and language switch. Nothing else: the page itself leads to the check. */
export async function SiteHeader() {
  const { nav } = await getCopy();
  return (
    <header className="site-header">
      <div className="wrap site-header-inner">
        <Link className="site-logo" href="/" aria-label={`${SITE.name}, ${nav.homeLabel}`}>
          <LogoMark className="site-logo-mark" />
          <LogoWord className="site-logo-text" />
        </Link>
        <LanguageSwitch />
      </div>
    </header>
  );
}
