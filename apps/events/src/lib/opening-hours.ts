import type { Lang } from "./i18n";

const DAY_INDEX: Record<string, number> = { Mo: 0, Tu: 1, We: 2, Th: 3, Fr: 4, Sa: 5, Su: 6 };
const DAY_IS = ["mánudaga", "þriðjudaga", "miðvikudaga", "fimmtudaga", "föstudaga", "laugardaga", "sunnudaga"];
const DAY_EN = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const DAY_NAME: Record<Lang, string[]> = {
  is: DAY_IS,
  en: DAY_EN,
  de: ["montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags", "sonntags"],
  fr: ["lundis", "mardis", "mercredis", "jeudis", "vendredis", "samedis", "dimanches"],
  es: ["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"],
  it: ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"],
  pl: ["poniedziałki", "wtorki", "środy", "czwartki", "piątki", "soboty", "niedziele"],
  zh: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
  ja: ["月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日", "日曜日"],
};
const HOURS_COPY: Record<Lang, { to: string; and: string; daily: string; range: string; opens: string; spanOpen: string }> = {
  is: { to: " til ", and: " og ", daily: "Alla daga", range: " til ", opens: "Opnar {time}, lokun ÓSTAÐFEST", spanOpen: "" },
  en: { to: " to ", and: " and ", daily: "Daily", range: " to ", opens: "Opens {time}, closing time not confirmed", spanOpen: "" },
  de: { to: " bis ", and: " und ", daily: "Täglich", range: " bis ", opens: "Öffnet {time}, Schließzeit nicht bestätigt", spanOpen: "" },
  fr: { to: " à ", and: " et ", daily: "Tous les jours", range: " au ", opens: "Ouvre à {time}, fermeture non confirmée", spanOpen: "de " },
  es: { to: " a ", and: " y ", daily: "Todos los días", range: " a ", opens: "Abre a las {time}, cierre sin confirmar", spanOpen: "" },
  it: { to: " alle ", and: " e ", daily: "Tutti i giorni", range: " a ", opens: "Apre alle {time}, chiusura non confermata", spanOpen: "dalle " },
  pl: { to: " do ", and: " i ", daily: "Codziennie", range: " do ", opens: "Otwarte od {time}, zamknięcie niepotwierdzone", spanOpen: "" },
  zh: { to: "至", and: "、", daily: "每天", range: "至", opens: "{time} 开始营业，关门时间未确认", spanOpen: "" },
  ja: { to: "から", and: "、", daily: "毎日", range: "から", opens: "{time} 開店、閉店時刻は未確認", spanOpen: "" },
};
const DAY_FROM: Partial<Record<Lang, string[]>> = {
  fr: ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"],
  it: ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"],
  pl: ["poniedziałku", "wtorku", "środy", "czwartku", "piątku", "soboty", "niedzieli"],
};
const DAY_ONE: Partial<Record<Lang, string[]>> = {
  fr: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"],
  it: ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"],
  pl: ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"],
};
const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

type Span = { open: number; close: number | null };
type DayHours = { closed: boolean; spans: Span[] };

const DAY_TOKEN = "(?:Mo|Tu|We|Th|Fr|Sa|Su)";
const DAY_PART = `${DAY_TOKEN}(?:\\s*-\\s*${DAY_TOKEN})?`;
const DAYS_RE = new RegExp(`^(${DAY_PART}(?:\\s*,\\s*${DAY_PART})*)\\s+(.+)$`);
const MONTH_RE = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+\d{1,2})?(?:\s*-\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+\d{1,2})?)?\s*:?\s*/;

function minutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 48 || minute > 59) return null;
  return hour * 60 + minute;
}

function expandDays(token: string): number[] | null {
  const days: number[] = [];
  for (const part of token.split(",")) {
    const bits = part.trim().split(/\s*-\s*/);
    if (bits.length === 1) {
      const day = DAY_INDEX[bits[0] ?? ""];
      if (day == null) return null;
      days.push(day);
      continue;
    }
    if (bits.length !== 2) return null;
    const start = DAY_INDEX[bits[0] ?? ""];
    const end = DAY_INDEX[bits[1] ?? ""];
    if (start == null || end == null) return null;
    let cursor = start;
    for (let i = 0; i < 7; i++) {
      days.push(cursor);
      if (cursor === end) break;
      cursor = (cursor + 1) % 7;
    }
  }
  return days.length ? [...new Set(days)] : null;
}

function parseSpans(text: string): { closed: boolean; spans: Span[] } | null {
  const cleaned = text.replace(/"[^"]*"/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  if (/^(off|closed)$/i.test(cleaned)) return { closed: true, spans: [] };
  const spans: Span[] = [];
  for (const part of cleaned.split(",")) {
    const piece = part.trim();
    const range = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(piece);
    if (range) {
      const open = minutes(range[1]!);
      const close = minutes(range[2]!);
      if (open == null || close == null) return null;
      spans.push({ open, close: close <= open ? close + 24 * 60 : close });
      continue;
    }
    const openEnded = /^(\d{1,2}:\d{2})\+$/.exec(piece);
    if (openEnded) {
      const open = minutes(openEnded[1]!);
      if (open == null) return null;
      // OSM "17:00+" states the opening only. A closing time is not invented.
      spans.push({ open, close: null });
      continue;
    }
    return null;
  }
  return spans.length ? { closed: false, spans } : null;
}

function monthApplies(rule: string, month: number): { applies: boolean; rest: string } | null {
  const match = MONTH_RE.exec(rule);
  if (!match) return { applies: true, rest: rule };
  const start = MONTHS[match[1]!];
  const end = match[2] ? MONTHS[match[2]] : start;
  if (start == null || end == null) return null;
  const applies = start <= end ? month >= start && month <= end : month >= start || month <= end;
  return { applies, rest: rule.slice(match[0].length).trim() };
}

/** Parse a common OpenStreetMap opening_hours string. Null when the string is not safely readable. */
export function parseOpeningHours(raw: string, on = new Date()): DayHours[] | null {
  const text = raw.replace(/"[^"]*"/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const days: DayHours[] = Array.from({ length: 7 }, () => ({ closed: true, spans: [] }));
  let stated = false;
  const month = on.getUTCMonth();
  const rules = text.split(";").flatMap((chunk) => {
    const parts: string[] = [];
    let current = "";
    for (const piece of chunk.split(",")) {
      if (current && /\d/.test(current) && /^(?:Mo|Tu|We|Th|Fr|Sa|Su)\b/.test(piece.trim())) {
        parts.push(current);
        current = piece;
      } else {
        current = current ? `${current},${piece}` : piece;
      }
    }
    if (current.trim()) parts.push(current);
    return parts;
  });
  for (const chunk of rules) {
    const rule = chunk.trim();
    if (!rule) continue;
    const seasonal = monthApplies(rule, month);
    if (!seasonal) return null;
    if (!seasonal.applies) continue;
    const body = seasonal.rest;
    if (!body) return null;
    const withDays = DAYS_RE.exec(body);
    const dayList = withDays ? expandDays(withDays[1]!) : [0, 1, 2, 3, 4, 5, 6];
    const hoursText = withDays ? withDays[2]! : body;
    if (!dayList) return null;
    const parsed = parseSpans(hoursText);
    if (!parsed) return null;
    stated = true;
    for (const day of dayList) days[day] = { closed: parsed.closed, spans: parsed.spans };
  }
  return stated ? days : null;
}

function clock(total: number): string {
  const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function spanText(spans: Span[], lang: Lang): string {
  const copy = HOURS_COPY[lang];
  return spans
    .map((span) => {
      if (span.close == null) return copy.opens.replace("{time}", clock(span.open));
      return `${copy.spanOpen}${clock(span.open)}${copy.to}${clock(span.close)}`;
    })
    .join(copy.and);
}

function dayRange(start: number, end: number, lang: Lang): string {
  const from = DAY_FROM[lang];
  if (from) {
    if (start === end) return DAY_ONE[lang]![start]!;
    if (lang === "fr") return `Du ${from[start]} au ${from[end]}`;
    if (lang === "it") return `Da ${from[start]} a ${from[end]}`;
    return `Od ${from[start]} do ${from[end]}`;
  }
  const names = DAY_NAME[lang];
  if (start === end) return names[start]!;
  return `${names[start]}${HOURS_COPY[lang].range}${names[end]}`;
}

/** Localised hours, or null when the stored string cannot be read safely. Never returns the raw OSM codes. */
export function formatOpeningHours(raw: string | null | undefined, lang: Lang, on = new Date()): string | null {
  if (!raw) return null;
  const days = parseOpeningHours(raw, on);
  if (!days) return null;
  const key = (day: DayHours) => (day.closed ? "closed" : day.spans.map((span) => `${span.open}-${span.close}`).join(","));
  if (days.every((day) => key(day) === key(days[0]!)) && !days[0]!.closed) {
    const spans = spanText(days[0]!.spans, lang);
    const gap = lang === "zh" || lang === "ja" ? "：" : days[0]!.spans.some((span) => span.close == null) ? ": " : " ";
    return `${HOURS_COPY[lang].daily}${gap}${spans}`;
  }
  const parts: string[] = [];
  let start = 0;
  while (start < 7) {
    let end = start;
    while (end + 1 < 7 && key(days[end + 1]!) === key(days[start]!)) end++;
    const day = days[start]!;
    if (!day.closed) parts.push(`${dayRange(start, end, lang)} ${spanText(day.spans, lang)}`);
    start = end + 1;
  }
  const locale = lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang;
  const stop = lang === "zh" || lang === "ja" ? "。" : ". ";
  return parts.length ? parts.map((part) => part.charAt(0).toLocaleUpperCase(locale) + part.slice(1)).join(stop) : null;
}

/** Opening-hour lines, one day span per item, each starting with a capital. */
export function openingHoursParts(raw: string | null | undefined, lang: Lang, on = new Date()): string[] | null {
  const text = formatOpeningHours(raw, lang, on);
  if (!text) return null;
  return text.split(lang === "zh" || lang === "ja" ? "。" : ". ").map((part) => part.replace(/[.。]$/, ""));
}

/** True when a sitting that starts at `when` and lasts `mealMinutes` fits inside stated hours. Null if hours are unknown. */
export function sittingFits(raw: string | null | undefined, when: Date, mealMinutes = 75): boolean | null {
  if (!raw) return null;
  const days = parseOpeningHours(raw, when);
  if (!days) return null;
  const weekday = (when.getUTCDay() + 6) % 7;
  const day = days[weekday]!;
  if (day.closed) return false;
  const start = when.getUTCHours() * 60 + when.getUTCMinutes();
  const end = start + mealMinutes;
  if (day.spans.some((span) => span.close != null && start >= span.open && end <= span.close)) return true;
  // Opening is known and closing is not: the sitting is not confirmed.
  if (day.spans.some((span) => span.close == null && start >= span.open)) return null;
  return false;
}

/** Opening and closing minutes for one UTC day. Null when the hours cannot be read. Close is null when the source only states an opening. */
export function hoursOnDay(raw: string | null | undefined, when: Date): { open: number; close: number | null } | null {
  if (!raw) return null;
  const days = parseOpeningHours(raw, when);
  if (!days) return null;
  const weekday = (when.getUTCDay() + 6) % 7;
  const day = days[weekday]!;
  if (day.closed || day.spans.length === 0) return null;
  const span = day.spans[0]!;
  return { open: span.open, close: span.close };
}
