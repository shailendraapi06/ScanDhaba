import type { MetadataRoute } from "next";
import { getPublicSiteData } from "@/lib/public/site";
import { getSiteOrigin } from "@/lib/public/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  if (!origin) return [];

  const data = await getPublicSiteData();
  if (!data) return [];

  const entries: MetadataRoute.Sitemap = [];
  const lastModified = new Date();

  if (data.profile.landing_enabled) {
    entries.push({
      url: `${origin}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    });
  }

  if (data.profile.public_menu_enabled) {
    entries.push({
      url: `${origin}/menu`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    });
  }

  return entries;
}
