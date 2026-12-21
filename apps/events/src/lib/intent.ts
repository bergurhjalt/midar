import type { EventFilters } from "./filters";
import type { WhenKey } from "./time";

export type Intent = {
  /** Remaining text search after known phrases are removed. Empty when the phrase was fully understood. */
  q?: string;
  when?: WhenKey;
  category?: string;
  postal?: string;
  city?: string;
  kids?: boolean;
  free?: boolean;
  accessible?: boolean;
  /** The visitor asked for a meal. Restaurant listings are not published yet. */
  dinner: boolean;
};

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .replace(/æ/g, "ae")
    .replace(/ö/g, "o");

/**
 * Turn a short Icelandic or English phrase into listing filters.
 * Unknown words stay in `q`. A dinner request is flagged and does not become an event search.
 */
export function parseIntent(raw: string): Intent {
  const original = raw.trim();
  let text = ` ${fold(original)} `;
  const intent: Intent = { dinner: false };

  const take = (pattern: RegExp) => {
    if (!pattern.test(text)) return false;
    text = text.replace(pattern, " ");
    return true;
  };

  if (take(/\b(i kvold|tonight)\b/) || take(/\b(i gangi|going on)\b/)) intent.when = "ikvold";
  else if (take(/\b(um helgina|this weekend|weekend)\b/)) intent.when = "helgin";
  else if (take(/\b(i dag|today)\b/)) intent.when = "idag";
  else if (take(/\b(a morgun|tomorrow)\b/)) intent.when = "amorgun";

  if (take(/\b(fyrir born|for kids|kids|born)\b/)) intent.kids = true;
  if (take(/\b(okeypis|free)\b/)) intent.free = true;
  if (take(/\b(adgengi|hjolastol|accessible|wheelchair)\b/)) intent.accessible = true;

  const postal = /\b(1\d{2}|2\d{2})\b/.exec(text);
  if (postal) {
    intent.postal = postal[1];
    text = text.replace(postal[0], " ");
  } else if (take(/\b(reykjavik|101|midbaenum|midbaer|city centre|downtown)\b/)) {
    intent.city = "Reykjavík";
  }

  const categories: [RegExp, string][] = [
    [/\b(tonleikar|tonlist|concerts?|music)\b/, "tonlist"],
    [/\b(leikhus|leiksyning|theatre|theater)\b/, "leikhus"],
    [/\b(bio|kvikmynd|cinema|film)\b/, "kvikmyndir"],
    [/\b(ithrottir|leikur|match|sport)\b/, "ithrottir"],
    [/\b(uppistand|comedy)\b/, "uppistand"],
    [/\b(syningar|syning|exhibitions?)\b/, "syningar"],
  ];
  for (const [pattern, slug] of categories) {
    if (take(pattern)) {
      intent.category = slug;
      break;
    }
  }

  if (/\b(kvoldverdur|kvoldverd|dinner|borda|bord|table|restaurant|veitingastadur|meal)\b/.test(text)) {
    intent.dinner = true;
    text = text.replace(/\b(rolegur|quiet|fyrir tvo|for two|tvo|two|kvoldverdur|kvoldverd|dinner|borda|bord|table|ut ad borda|restaurant|veitingastadur|meal)\b/g, " ");
  }

  const leftover = text
    .replace(/\b(hvad er|what is|gangi|og|and|i|in|a|the|fyrir|for|med|with)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (leftover && !intent.dinner) intent.q = leftover;
  return intent;
}

/** Apply a parsed phrase on top of explicit URL filters. Explicit filters win. */
export function applyIntent(filters: EventFilters, intent: Intent): EventFilters {
  return {
    ...filters,
    q: filters.q ?? intent.q,
    when: filters.when ?? intent.when,
    category: filters.category ?? intent.category,
    postal: filters.postal ?? intent.postal,
    city: filters.city ?? intent.city,
    kids: filters.kids ?? intent.kids,
    free: filters.free ?? intent.free,
    accessible: filters.accessible ?? intent.accessible,
  };
}
