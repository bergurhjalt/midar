/** Text and date helpers shared by adapters. Iceland is UTC all year, so "local" == UTC. */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  middot: "·",
  ndash: "–",
  mdash: "—",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  eacute: "é",
  aacute: "á",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  yacute: "ý",
  eth: "ð",
  thorn: "þ",
  aelig: "æ",
  ouml: "ö",
  Eacute: "É",
  Aacute: "Á",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  Yacute: "Ý",
  ETH: "Ð",
  THORN: "Þ",
  AElig: "Æ",
  Ouml: "Ö",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body: string) => {
    if (body[0] === "#") {
      const code = body[1]?.toLowerCase() === "x" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return NAMED_ENTITIES[body] ?? m;
  });
}

/** HTML to readable plain text: block elements become line breaks, inline tags vanish. */
export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr|blockquote|section|article)>/gi, "\n\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replaceAll(String.fromCharCode(0xa0), " ") // non-breaking spaces
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function truncate(s: string | undefined, max: number): string | undefined {
  if (!s) return undefined;
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

const IS_MAP: Record<string, string> = { þ: "th", ð: "d", æ: "ae", ö: "o" };

/** Lowercase, ASCII-folded, punctuation-free form for comparisons. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[þðæö]/g, (c) => IS_MAP[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Title form for duplicate detection: drops bracketed suffixes, "uppselt", "aukasýning" etc. */
export function normalizeTitle(s: string): string {
  return normalize(
    s
      .replace(/\s*[([].*?[)\]]\s*/g, " ")
      .replace(/\b(uppselt|aukat[oó]nleikar|aukas[yý]ning|s[oó]ld out|frums[yý]ning|forsala)\b/gi, " "),
  );
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = s.replace(/\s+/g, " ");
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** Sørensen–Dice similarity of character bigrams, 0..1. */
export function dice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ba = bigrams(a);
  const bb = bigrams(b);
  let inter = 0;
  for (const [g, n] of ba) inter += Math.min(n, bb.get(g) ?? 0);
  let total = 0;
  for (const n of ba.values()) total += n;
  for (const n of bb.values()) total += n;
  return total === 0 ? 0 : (2 * inter) / total;
}

/** Great-circle distance in metres. */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const DAY_MS = 86_400_000;

export function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" + "HH:MM" in Iceland time (UTC). */
export function atTime(day: string, time: string | undefined | null): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const t = time && /^\d{1,2}:\d{2}/.test(time) ? time.slice(0, 5).padStart(5, "0") : "00:00";
  const d = new Date(`${day}T${t}:00Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** "HH:MM" (or "H:MM", "HH:MM:SS") when the text holds a clock time, else undefined. */
export function clockTime(s: string | undefined | null): string | undefined {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(s?.trim() ?? "");
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, "0")}:${m[2]}` : undefined;
}

/**
 * An ISO date-time as Reykjavík time. Iceland is UTC+0 all year with no daylight saving, so a string
 * without a zone ("2026-12-21T20:00:00", "2026-12-21 20:00") is read as UTC, never in the zone of the
 * server that happens to run the ingest. A string with Z or an offset keeps it. A bare date is that
 * day at 00:00. Anything else is undefined.
 */
export function parseReykjavikIso(s: string | undefined | null): Date | undefined {
  const t = s?.trim();
  if (!t) return undefined;
  let iso: string;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) iso = `${t}T00:00:00Z`;
  else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(t)) iso = `${t.replace(" ", "T")}Z`;
  else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(t)) iso = t.replace(" ", "T");
  else return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** One showing as a source published it. allDay: a date with no clock time. */
export type PublishedSlot = { startsAt: Date; endsAt?: Date; allDay?: boolean };

const RUN_HORIZON_DAYS = 30;

/**
 * The showings a listing really publishes, never more. A clock time is only ever one the source gave.
 *   - one day with a start time: one showing at that time (an end on the same night is kept, an end
 *     before the start means it runs past midnight)
 *   - one day without a time: one all-day showing on that day
 *   - several days (a run, an exhibition, "18. sep - 19. des"): a run. No clock time is invented for
 *     it, not even the first day's: one all-day marker per day inside [from, from + 30 days], each
 *     carrying the run's last day as endsAt, so the site can say "Stendur yfir til 17. jan." and keep
 *     it among exhibitions instead of in the evening's listings.
 * Days are ISO "YYYY-MM-DD" in Reykjavík time.
 */
export function publishedSlots(input: { startDay: string; endDay?: string; startTime?: string; endTime?: string }, opts: { from: Date; horizonDays?: number }): PublishedSlot[] {
  const start = atTime(input.startDay, "00:00");
  if (!start) return [];
  const endDayDate = input.endDay ? atTime(input.endDay, "00:00") : undefined;
  const lastDay = endDayDate && endDayDate > start ? endDayDate : start;
  const startTime = clockTime(input.startTime);
  const endTime = clockTime(input.endTime);
  const nights = Math.round((lastDay.getTime() - start.getTime()) / DAY_MS);
  // A night out ("fös. 21:00 til lau. 02:00") is one showing, not a two-day run.
  const overnight = nights === 1 && startTime && endTime && endTime < startTime;
  if (nights === 0 || overnight) {
    if (!startTime) return [{ startsAt: start, allDay: true }];
    const startsAt = atTime(input.startDay, startTime)!;
    let endsAt = endTime ? atTime(isoDate(lastDay), endTime) : undefined;
    // "20:00–20:00" names no end; "21:00–00:00" ends after midnight.
    if (endsAt && endsAt <= startsAt) endsAt = nights === 0 && endTime !== startTime ? new Date(endsAt.getTime() + DAY_MS) : undefined;
    return [{ startsAt, ...(endsAt && endsAt > startsAt ? { endsAt } : {}) }];
  }
  const horizonDays = opts.horizonDays ?? RUN_HORIZON_DAYS;
  const today = startOfUtcDay(opts.from).getTime();
  const first = Math.max(start.getTime(), today);
  const last = Math.min(lastDay.getTime(), today + horizonDays * DAY_MS);
  const slots: PublishedSlot[] = [];
  for (let day = first; day <= last; day += DAY_MS) slots.push({ startsAt: new Date(day), endsAt: lastDay, allDay: true });
  return slots;
}

/** "5.400-6.000 kr." → [5400, 6000]; "Ókeypis" → [0, 0]; unknown → undefined. */
export function parsePriceIsk(s: string | undefined | null): [number, number] | undefined {
  if (!s) return undefined;
  const t = s.toLowerCase();
  if (/\b(ókeypis|frítt|free|enginn aðgangseyrir|aðgangur ókeypis)\b/.test(t)) return [0, 0];
  const nums = [...t.replace(/\.(?=\d{3})/g, "").matchAll(/\d{2,6}/g)].map((m) => Number(m[0])).filter((n) => n >= 0 && n < 1_000_000);
  if (nums.length === 0) return undefined;
  return [Math.min(...nums), Math.max(...nums)];
}

export const FREE_RE = /\b(ókeypis|frítt inn|frír aðgangur|aðgangur er ókeypis|aðgangur ókeypis|enginn aðgangseyrir|free admission|free entry|admission is free)\b/i;

const IS_LETTERS = /[þðæöáéíóúýÞÐÆÖÁÉÍÓÚÝ]/;
const IS_WORDS = /\b(og|í|á|fyrir|með|um|við|frá|til|af|hjá|sýning|tónleikar|vikulegar|samfélagsstundir|brautryðjendur|kvöld|helgi)\b/i;
const EN_WORDS = /\b(the|and|of|with|for|by|in|at|on|weekly|community|meetups?|exhibition|concert|workshop|pioneers|architecture|night|live|presents|tour|show)\b/i;

/**
 * Rough language of a title. Icelandic letters or common Icelandic words mean "is"; ASCII with
 * common English words means "en"; a bare name ("ANOK") is "unknown". Good enough to tell the
 * Icelandic and English listing of one event apart, which is all it is used for.
 */
export function titleLanguage(s: string): "is" | "en" | "unknown" {
  if (IS_LETTERS.test(s) || IS_WORDS.test(s)) return "is";
  if (EN_WORDS.test(s)) return "en";
  return "unknown";
}

/**
 * One normalised title is the whole-word start of the other ("anok" and "anok iceland airwaves
 * partner event hallgrimskirkja"). The shorter must have at least 4 characters.
 */
export function titleContains(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 4) return false;
  return long === short || long.startsWith(`${short} `);
}
