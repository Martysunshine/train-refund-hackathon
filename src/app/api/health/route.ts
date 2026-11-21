import { getFeatures } from "@/lib/config/env";
import { json } from "@/lib/http/guards";
import { RULES_VERSION } from "@/lib/rules/version";

export const dynamic = "force-dynamic";

/** Uptime check. Contains no form values and no secrets, only feature booleans. */
export function GET() {
  const f = getFeatures();
  return json({
    ok: true,
    rulesVersion: RULES_VERSION,
    features: {
      delayLookup: f.delayLookup,
      analytics: f.analytics,
      indexable: f.indexable,
      photoReading: f.photoReading,
      claimEmail: f.claimEmail,
      emailSending: f.emailSending,
      emailLive: f.emailLive,
    },
  });
}
