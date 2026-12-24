import { KNOWN_FESTIVALS, type FestivalDef } from "@midar/ingest";
import type { Lang } from "./i18n";

/**
 * The festival description to show, and its language. Our own seeded text (current or an earlier
 * version still in the database) is shown in the reader's language. Text an admin wrote is shown
 * as written and marked Icelandic, so an English page never passes it off as English.
 */
export function festivalDescription(f: { slug: string; description: string | null }, lang: Lang, defs: FestivalDef[] = KNOWN_FESTIVALS): { text: string; lang: Lang } | null {
  const def = defs.find((d) => d.slug === f.slug);
  const ours = def && (f.description == null || f.description === def.description || def.replaces?.includes(f.description));
  if (ours && def.description) return lang === "en" && def.descriptionEn ? { text: def.descriptionEn, lang: "en" } : { text: def.description, lang: "is" };
  return f.description ? { text: f.description, lang: "is" } : null;
}
