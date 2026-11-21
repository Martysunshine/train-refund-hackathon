import type { Metadata } from "next";
import Link from "next/link";
import { DemoSubmission } from "@/components/pipeline/DemoSubmission";
import { ContentPage } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { getCopy } from "@/lib/i18n/server";
import { pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = await getCopy();
  return { title: meta.titles.demo, robots: { index: false, follow: false } };
}

export default async function DemoPage() {
  const { pipeline, chrome } = await getCopy();
  const config = pipelineConfig();
  if (!config?.demo || !config.sendingEnabled) {
    return (
      <ContentPage>
        <h1>{pipeline.disabledTitle}</h1>
        <p>{pipeline.disabledBody}</p>
        <p>
          <Link href="/">{pipeline.backToCalculator}</Link>
        </p>
      </ContentPage>
    );
  }
  const recipient = chrome.mockRecipient;

  return (
    <ContentPage>
      <p className="demo-banner" role="note">
        {pipeline.demoBanner}
      </p>
      <h1>{pipeline.demoTitle(SITE.name)}</h1>
      <p>{pipeline.demoIntro}</p>
      <DemoSubmission recipient={recipient} authority={chrome.authorityText(SITE.name)} />
    </ContentPage>
  );
}
