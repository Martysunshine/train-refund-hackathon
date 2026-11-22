import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config/env";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return ["", "/impressum", "/nutzungsbedingungen", "/datenschutz", "/kontakt"].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: "monthly",
    priority: path === "" ? 1 : 0.3,
  }));
}
