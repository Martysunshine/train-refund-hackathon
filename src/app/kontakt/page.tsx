import type { Metadata } from "next";
import { ContentPage } from "@/components/site/ContentPage";
import { KontaktDe } from "@/content/legal/kontakt.de";
import { KontaktEn } from "@/content/legal/kontakt.en";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "en" ? "Contact" : "Kontakt" };
}

export default async function KontaktPage() {
  const locale = await getLocale();
  return <ContentPage>{locale === "en" ? <KontaktEn /> : <KontaktDe />}</ContentPage>;
}
