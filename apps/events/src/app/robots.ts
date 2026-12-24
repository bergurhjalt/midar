import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Swap links (?matur=, ?eftir=) are endless variants of one plan. Keep crawlers on the default plan.
      disallow: ["/admin", "/api/", "/vistad", "/*?*matur=", "/*?*eftir="],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
