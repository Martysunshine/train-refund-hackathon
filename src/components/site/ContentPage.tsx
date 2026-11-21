import type { ReactNode } from "react";
import { hasPlaceholder } from "@/config/site";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function ContentPage({ children, lookupAttribution = false }: { children: ReactNode; lookupAttribution?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="wrap">
          <article className="page">{children}</article>
        </div>
      </main>
      <SiteFooter showLookupAttribution={lookupAttribution} />
    </>
  );
}

/** Renders an operator detail and visibly marks unfilled placeholders. */
export function Value({ children }: { children: string }) {
  if (hasPlaceholder(children)) return <mark className="placeholder">{children}</mark>;
  return <>{children}</>;
}
