import type { MetadataRoute } from "next";
import { getFeatures, siteUrl } from "@/lib/config/env";

export const dynamic = "force-dynamic";

/** Production allows indexing of public pages; staging and local stay out of search results. */
export default function robots(): MetadataRoute.Robots {
  if (!getFeatures().indexable) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/status/", "/demo/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
