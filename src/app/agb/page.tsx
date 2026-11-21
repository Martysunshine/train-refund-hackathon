import type { Metadata } from "next";
import { ContentPage } from "@/components/site/ContentPage";
import { AgbDe } from "@/content/legal/agb.de";
import { AgbEn } from "@/content/legal/agb.en";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "en" ? "Terms" : "AGB" };
}

export default async function AgbPage() {
  const locale = await getLocale();
  const feePercent = Number(process.env.FEE_BPS ?? 2000) / 100;
  return (
    <ContentPage>
      {locale === "en" ? <AgbEn feePercent={feePercent} /> : <AgbDe feePercent={feePercent} />}
    </ContentPage>
  );
}
