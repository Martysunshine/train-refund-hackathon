import type { Metadata } from "next";
import Link from "next/link";
import { ClaimStatus } from "@/components/pipeline/ClaimStatus";
import { ContentPage } from "@/components/site/ContentPage";
import { getCopy } from "@/lib/i18n/server";
import { type ClaimStatusView, getClaimView, resolveStatusToken } from "@/lib/pipeline/claims";
import { withDb } from "@/lib/pipeline/db";
import { pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const { meta } = await getCopy();
  return { title: meta.titles.status, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function StatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { pipeline } = await getCopy();
  const config = pipelineConfig();
  if (!config) {
    return (
      <ContentPage>
        <h1>{pipeline.disabledTitle}</h1>
        <p>{pipeline.disabledBody}</p>
      </ContentPage>
    );
  }

  let loaded: { view: ClaimStatusView } | { error: "not_found" | "expired" | "revoked" } | null;
  try {
    loaded = await withDb(config.databaseUrl, async (db) => {
      const resolved = await resolveStatusToken(db, token, new Date());
      if (!resolved.ok) return { error: resolved.error };
      const view = await getClaimView(db, resolved.claimId);
      return view ? { view } : { error: "not_found" as const };
    });
  } catch {
    loaded = null;
  }

  if (loaded === null) {
    return (
      <ContentPage>
        <h1>{pipeline.status.title}</h1>
        <p role="alert">{pipeline.status.unavailable}</p>
      </ContentPage>
    );
  }

  if ("error" in loaded) {
    return (
      <ContentPage>
        <h1>{pipeline.status.invalidTitle}</h1>
        <p>{pipeline.status.invalidBody[loaded.error ?? "not_found"]}</p>
        <p>
          <Link href="/">{pipeline.backToCalculator}</Link>
        </p>
      </ContentPage>
    );
  }

  return (
    <ContentPage>
      {loaded.view.synthetic ? (
        <p className="demo-banner" role="note">
          {pipeline.demoBanner}
        </p>
      ) : null}
      <h1>{pipeline.status.title}</h1>
      <ClaimStatus token={token} initial={loaded.view} />
    </ContentPage>
  );
}
