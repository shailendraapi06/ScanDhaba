import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/public/seo";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/menu", "/privacy"],
      disallow: ["/admin", "/api", "/r"],
    },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}
