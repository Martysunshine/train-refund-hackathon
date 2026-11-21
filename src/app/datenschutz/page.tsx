import type { Metadata } from "next";
import { ContentPage } from "@/components/site/ContentPage";
import { DatenschutzDe } from "@/content/legal/datenschutz.de";
import { DatenschutzEn } from "@/content/legal/datenschutz.en";
import { getFeatures } from "@/lib/config/env";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "en" ? "Privacy" : "Datenschutz" };
}

export default async function DatenschutzPage() {
  const locale = await getLocale();
  const features = getFeatures();

  return (
    <ContentPage lookupAttribution={features.delayLookup}>
      {locale === "en" ? <DatenschutzEn features={features} /> : <DatenschutzDe features={features} />}
    </ContentPage>
  );
}
