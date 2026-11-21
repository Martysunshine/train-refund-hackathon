import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import { getFeatures, siteUrl } from "@/lib/config/env";
import { sans } from "@/design/font";
import { nav } from "@/lib/copy/de";
import "./globals.css";
import "@/design/index.css";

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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className={sans.variable} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#rechner">
          {nav.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
