import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { listEventSlugs } from "@/server/data/events";
import { listCategories, listVenues } from "@/server/data/places";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [events, categories, venues] = await Promise.all([listEventSlugs(), listCategories(), listVenues()]);
  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: absoluteUrl("/vidburdir"), lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: absoluteUrl("/flokkar"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/stadir"), changeFrequency: "weekly", priority: 0.6 },
    ...categories.map((c) => ({ url: absoluteUrl(`/flokkar/${c.slug}`), changeFrequency: "daily" as const, priority: 0.7 })),
    ...venues.map((v) => ({ url: absoluteUrl(`/stadir/${v.slug}`), changeFrequency: "daily" as const, priority: 0.6 })),
    ...events.map((e) => ({
      url: absoluteUrl(`/vidburdir/${e.slug}`),
      lastModified: e.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
