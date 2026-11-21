import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import { getFeatures, siteUrl } from "@/lib/config/env";
import { sans } from "@/design/font";
import { copyFor } from "@/lib/copy";
import { LocaleProvider } from "@/lib/i18n/client";
import { getCopy, getLocale } from "@/lib/i18n/server";
import "./globals.css";
import "@/design/index.css";
import "@/design/claims.css";
import "@/design/admin.css";

// Render every page per request: robots/noindex and feature flags come from runtime
// variables, so nothing environment-specific is frozen into the build.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const features = getFeatures();
  const { meta } = await getCopy();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${SITE.name}: ${meta.tagline}`, template: `%s · ${SITE.name}` },
    description: meta.description,
    applicationName: SITE.name,
    alternates: { canonical: "/" },
    robots: features.indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: meta.ogLocale,
      siteName: SITE.name,
      title: `${SITE.name}: ${meta.tagline}`,
      description: meta.description,
    },
    twitter: { card: "summary_large_image" },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f8f4",
  colorScheme: "light",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const { meta, nav } = copyFor(locale);
  return (
    <html lang={meta.htmlLang} className={sans.variable} data-scroll-behavior="smooth">
      <body>
        <LocaleProvider locale={locale}>
          <a className="skip-link" href="#rechner">
            {nav.skip}
          </a>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
