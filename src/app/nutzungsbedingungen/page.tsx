import type { Metadata } from "next";
import { ContentPage } from "@/components/site/ContentPage";
import { NutzungsbedingungenDe } from "@/content/legal/nutzungsbedingungen.de";
import { NutzungsbedingungenEn } from "@/content/legal/nutzungsbedingungen.en";
import { getFeatures } from "@/lib/config/env";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "en" ? "Terms of use" : "Nutzungsbedingungen" };
}

export default async function NutzungsbedingungenPage() {
  const locale = await getLocale();
  return (
    <ContentPage lookupAttribution={getFeatures().delayLookup}>
      {locale === "en" ? <NutzungsbedingungenEn /> : <NutzungsbedingungenDe />}
    </ContentPage>
  );
}
