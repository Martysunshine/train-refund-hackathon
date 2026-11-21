import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import { getFeatures, siteUrl } from "@/lib/config/env";
import { nav } from "@/lib/copy/de";
import "./globals.css";

// Render every page per request: robots/noindex and feature flags come from runtime
// variables, so nothing environment-specific is frozen into the build.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const features = getFeatures();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s · ${SITE.name}` },
    description: SITE.description,
    applicationName: SITE.name,
    alternates: { canonical: "/" },
    robots: features.indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "de_DE",
      siteName: SITE.name,
      title: `${SITE.name}: ${SITE.tagline}`,
      description: SITE.description,
    },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>
        <a className="skip-link" href="#rechner">
          {nav.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
