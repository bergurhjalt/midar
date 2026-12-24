import type { MetadataRoute } from "next";
import { categoryDef } from "@/lib/categories";
import { localize } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";
import { listEventSlugs } from "@/server/data/events";
import { listFestivalSlugs } from "@/server/data/festivals";
import { listCategories, listVenues } from "@/server/data/places";
import { listedRestaurantSlugs } from "@/lib/restaurant-slug";
import { listedStaySlugs } from "@/lib/stay-slug";

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];
type Extra = Omit<Entry, "url" | "alternates">;

/**
 * Each page twice, once per language, and each entry lists both as hreflang alternates. `path` is
 * the Icelandic (unprefixed) path.
 */
function page(path: string, rest: Extra = {}): Entry[] {
  const languages = { is: absoluteUrl(path), en: absoluteUrl(localize(path, "en")), "x-default": absoluteUrl(path) };
  return [
    { url: languages.is, alternates: { languages }, ...rest },
    { url: languages.en, alternates: { languages }, ...rest },
  ];
}

/** Pages that need no database: the build and a site without DATABASE_URL still get a sitemap. */
function staticPages(listsChanged?: Date): Entry[] {
  const changed = listsChanged ? { lastModified: listsChanged } : {};
  return [
    ...page("/", { ...changed, changeFrequency: "hourly", priority: 1 }),
    ...page("/vidburdir", { ...changed, changeFrequency: "hourly", priority: 0.9 }),
    ...page("/flokkar", { changeFrequency: "weekly", priority: 0.5 }),
    ...page("/bio", { ...changed, changeFrequency: "daily", priority: 0.9 }),
    ...page("/ithrottir", { ...changed, changeFrequency: "daily", priority: 0.9 }),
    ...page("/leikhus", { ...changed, changeFrequency: "daily", priority: 0.9 }),
    ...page("/stadir", { changeFrequency: "weekly", priority: 0.6 }),
    ...page("/hatidir", { changeFrequency: "weekly", priority: 0.6 }),
    ...page("/senda-inn", { changeFrequency: "monthly", priority: 0.3 }),
    ...page("/spjall", { changeFrequency: "weekly", priority: 0.4 }),
    ...page("/hugmyndir", { changeFrequency: "hourly", priority: 0.8 }),
    ...page("/sidasti-sens", { ...changed, changeFrequency: "hourly", priority: 0.8 }),
    ...page("/matur-og-drykkur", { changeFrequency: "daily", priority: 0.8 }),
    ...listedRestaurantSlugs().flatMap((slug) => page(`/matur-og-drykkur/${slug}`, { changeFrequency: "weekly", priority: 0.5 })),
    ...page("/gisting", { changeFrequency: "weekly", priority: 0.6 }),
    ...listedStaySlugs().flatMap((slug) => page(`/gisting/${slug}`, { changeFrequency: "weekly", priority: 0.4 })),
    ...page("/gjafabref", { changeFrequency: "monthly", priority: 0.3 }),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!process.env.DATABASE_URL) return staticPages();
  const [events, categories, venues, festivals] = await Promise.all([listEventSlugs(), listCategories(), listVenues(), listFestivalSlugs()]);
  // List pages change when an event on them does: the newest event change is their last change.
  const latest = events.reduce<Date | undefined>((max, e) => (e.updatedAt && (!max || e.updatedAt > max) ? e.updatedAt : max), undefined);
  const changed = latest ? { lastModified: latest } : {};
  return [
    ...staticPages(latest),
    ...festivals.flatMap((f) => page(`/hatidir/${f.slug}`, { lastModified: f.updatedAt, changeFrequency: "daily", priority: 0.8 })),
    ...categories.filter((c) => categoryDef(c.slug) && !["kvikmyndir", "ithrottir", "leikhus", "hatidir", "matur-og-drykkur"].includes(c.slug)).flatMap((c) => page(categoryDef(c.slug)!.path, { ...changed, changeFrequency: "daily", priority: 0.8 })),
    ...venues.flatMap((v) => page(`/stadir/${v.slug}`, { changeFrequency: "daily", priority: 0.6 })),
    ...events.flatMap((e) => page(`/vidburdir/${e.slug}`, { lastModified: e.updatedAt, changeFrequency: "daily", priority: 0.8 })),
  ];
}
