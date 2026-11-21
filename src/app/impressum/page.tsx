import type { Metadata } from "next";
import { ContentPage } from "@/components/site/ContentPage";
import { ImpressumDe } from "@/content/legal/impressum.de";
import { ImpressumEn } from "@/content/legal/impressum.en";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "en" ? "Legal notice" : "Impressum" };
}

export default async function ImpressumPage() {
  const locale = await getLocale();
  return <ContentPage>{locale === "en" ? <ImpressumEn /> : <ImpressumDe />}</ContentPage>;
}
