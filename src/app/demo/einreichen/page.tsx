import type { Metadata } from "next";
import Link from "next/link";
import { DemoSubmission } from "@/components/pipeline/DemoSubmission";
import { ContentPage } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { pipeline } from "@/lib/copy/de";
import { authorityText } from "@/lib/pipeline/demo";
import { createMockProvider } from "@/lib/pipeline/providers/mock";
import { pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Demo: Einreichung", robots: { index: false, follow: false } };

export default function DemoPage() {
  const config = pipelineConfig();
  if (!config || !config.sendingEnabled) {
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
  // The recipient label is static; no query runs here.
  const recipient = createMockProvider({ query: async () => ({ rows: [], rowCount: 0 }) }).recipientLabel;

  return (
    <ContentPage>
      <p className="demo-banner" role="note">
        {pipeline.demoBanner}
      </p>
      <h1>{pipeline.demoTitle(SITE.name)}</h1>
      <p>{pipeline.demoIntro}</p>
      <DemoSubmission recipient={recipient} authority={authorityText(SITE.name)} />
    </ContentPage>
  );
}
