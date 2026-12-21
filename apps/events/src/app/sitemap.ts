import type { MetadataRoute } from "next";
import { categoryDef } from "@/lib/categories";
import { localize } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";
import { listEventSlugs } from "@/server/data/events";
import { listFestivalSlugs } from "@/server/data/festivals";
import { listCategories, listVenues } from "@/server/data/places";
import { restaurantSlugMap } from "@/lib/restaurant-slug";
import { staySlugMap } from "@/lib/stay-slug";

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/** One entry per Icelandic page with its English twin as an hreflang alternate. */
function page(path: string, rest: Omit<Entry, "url" | "alternates"> = {}): Entry {
  return { url: absoluteUrl(path), alternates: { languages: { is: absoluteUrl(path), en: absoluteUrl(localize(path, "en")), "x-default": absoluteUrl(path) } }, ...rest };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [events, categories, venues, festivals] = await Promise.all([listEventSlugs(), listCategories(), listVenues(), listFestivalSlugs()]);
  const now = new Date();
  return [
    page("/", { lastModified: now, changeFrequency: "hourly", priority: 1 }),
    page("/vidburdir", { lastModified: now, changeFrequency: "hourly", priority: 0.9 }),
    page("/flokkar", { changeFrequency: "weekly", priority: 0.5 }),
    page("/bio", { lastModified: now, changeFrequency: "daily", priority: 0.9 }),
    page("/ithrottir", { lastModified: now, changeFrequency: "daily", priority: 0.9 }),
    page("/leikhus", { lastModified: now, changeFrequency: "daily", priority: 0.9 }),
    page("/stadir", { changeFrequency: "weekly", priority: 0.6 }),
    page("/hatidir", { changeFrequency: "weekly", priority: 0.6 }),
    page("/senda-inn", { changeFrequency: "monthly", priority: 0.3 }),
    page("/spjall", { changeFrequency: "weekly", priority: 0.4 }),
    page("/hugmyndir", { changeFrequency: "hourly", priority: 0.8 }),
    page("/matur-og-drykkur", { changeFrequency: "daily", priority: 0.8 }),
    ...[...restaurantSlugMap().keys()].map((slug) => page(`/matur-og-drykkur/${slug}`, { changeFrequency: "weekly", priority: 0.5 })),
    page("/gisting", { changeFrequency: "weekly", priority: 0.6 }),
    ...[...staySlugMap().keys()].map((slug) => page(`/gisting/${slug}`, { changeFrequency: "weekly", priority: 0.4 })),
    page("/gjafabref", { changeFrequency: "monthly", priority: 0.3 }),
    ...festivals.map((f) => page(`/hatidir/${f.slug}`, { lastModified: f.updatedAt, changeFrequency: "daily", priority: 0.8 })),
    ...categories.filter((c) => categoryDef(c.slug) && !["kvikmyndir", "ithrottir", "leikhus", "hatidir"].includes(c.slug)).map((c) => page(categoryDef(c.slug)!.path, { lastModified: now, changeFrequency: "daily", priority: 0.8 })),
    ...venues.map((v) => page(`/stadir/${v.slug}`, { changeFrequency: "daily", priority: 0.6 })),
    ...events.map((e) => page(`/vidburdir/${e.slug}`, { lastModified: e.updatedAt, changeFrequency: "daily", priority: 0.8 })),
  ];
}
