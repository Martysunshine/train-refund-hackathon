import type { Metadata } from "next";
import Link from "next/link";
import { IntakeFlow } from "@/components/intake/IntakeFlow";
import { ContentPage } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { clientFeatures, getFeatures } from "@/lib/config/env";
import { getCopy } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { claims } = await getCopy();
  return { title: claims.intake.title, robots: { index: false, follow: false } };
}

export default async function IntakePage() {
  const { claims, pipeline } = await getCopy();
  const features = clientFeatures(getFeatures());
  if (!features.agentIntake) {
    return (
      <ContentPage>
        <h1>{pipeline.disabledTitle}</h1>
        <p>
          <Link href="/">{pipeline.backToCalculator}</Link>
        </p>
      </ContentPage>
    );
  }
  return (
    <ContentPage>
      <h1>{claims.intake.title}</h1>
      <p className="intake-intro">{claims.intake.intro}</p>
      <IntakeFlow feeBps={features.feeBps} aiReading={features.aiReading} productName={SITE.name} />
    </ContentPage>
  );
}
