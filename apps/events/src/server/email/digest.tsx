import "server-only";
import { getDb, type DigestRegion } from "@midar/db";
import { sql } from "drizzle-orm";
import type { EmailEvent } from "@/emails/components";
import { DigestEmail, emailCopy } from "@/emails/templates";
import { formatPrice } from "@/lib/format";
import { eventTitle, localize, t, type Lang } from "@/lib/i18n";
import { isLang } from "@/lib/locale";
import { absoluteUrl } from "@/lib/site";
import { formatDate, formatWhen, rangeFor } from "@/lib/time";
import { largestUrl } from "@/lib/images";
import { listPinned, searchEvents, type EventSummary } from "../data/events";
import { manageUrl, renderEmail, sendEmail } from "./subscriptions";

/** Towns per digest region, compared case- and accent-insensitively against the venue's city. */
const REGION_CITIES: Record<Exclude<DigestRegion, "allt">, string[]> = {
  hofudborgarsvaedid: ["reykjavik", "kopavogur", "hafnarfjordur", "gardabaer", "mosfellsbaer", "seltjarnarnes", "alftanes", "kjalarnes"],
  akureyri: ["akureyri", "hrisey", "grimsey", "dalvik", "olafsfjordur", "siglufjordur", "husavik", "myvatn", "reykjahlid", "eyjafjardarsveit", "svalbardseyri"],
};

const fold = (s: string | null) =>
  (s ?? "")
    .toLowerCase()
    .replace(/þ/g, "th")
    .replace(/ð/g, "d")
    .replace(/æ/g, "ae")
    .replace(/ö/g, "o")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

export function inRegion(e: Pick<EventSummary, "venueCity">, region: DigestRegion): boolean {
  if (region === "allt") return true;
  const city = fold(e.venueCity);
  return REGION_CITIES[region].some((c) => city.startsWith(c));
}

const DIGEST_SIZE = 8;
const PICKS_SIZE = 3;

function toEmail(e: EventSummary, lang: Lang, now: Date): EmailEvent {
  return {
    title: eventTitle(e, lang),
    url: absoluteUrl(localize(`/vidburdir/${e.slug}`, lang)),
    when: formatWhen(e.nextStart, now, lang, e.allDay),
    place: [e.venueName, e.venueCity].filter(Boolean).join(", ") || null,
    price: formatPrice(e.priceMin, e.priceMax, e.isFree, lang),
    imageUrl: (() => { const u = largestUrl(e.picture); return u ? (u.startsWith("/") ? absoluteUrl(u) : u) : null; })(),
  };
}

export type DigestContent = { picks: EventSummary[]; events: EventSummary[] };

/** The weekend's top events by importance for a region, plus pinned picks ("Val ritstjórnar"). */
export async function buildDigest(region: DigestRegion, now = new Date()): Promise<DigestContent> {
  const [weekend, pinned] = await Promise.all([searchEvents({ when: "helgin", sort: "mikilvaegt", page: 1, limit: 100 }, now), listPinned(10, now)]);
  const picks = pinned.filter((e) => inRegion(e, region)).slice(0, PICKS_SIZE);
  const pickIds = new Set(picks.map((e) => e.id));
  const events = weekend.items.filter((e) => inRegion(e, region) && !pickIds.has(e.id)).slice(0, DIGEST_SIZE);
  return { picks, events };
}

export type DigestReport = { subscribers: number; sent: number; duplicates: number; empty: number; weekend: string };

/**
 * Sends "Helgin" to every confirmed, active subscriber. Run on Thursday by cron. The dedupe key is
 * the weekend's Friday plus the contact, so a rerun the same week sends nothing twice.
 */
export async function sendDigest(now = new Date(), only?: string[]): Promise<DigestReport> {
  const range = rangeFor("helgin", now);
  const weekendKey = range.from.toISOString().slice(0, 10);
  const subs = await getDb().execute<{ contact_id: string; email: string; locale: string; region: DigestRegion }>(sql`
    select c.id as contact_id, c.email, c.locale, d.region
    from digest_subscriptions d join email_contacts c on c.id = d.contact_id
    where d.active and d.confirmed_at is not null and c.unsubscribed_at is null`);
  const report: DigestReport = { subscribers: subs.rows.length, sent: 0, duplicates: 0, empty: 0, weekend: weekendKey };
  const cache = new Map<DigestRegion, DigestContent>();
  for (const sub of subs.rows) {
    if (only && !only.includes(sub.email)) continue;
    const lang: Lang = isLang(sub.locale) ? sub.locale : "is";
    let content = cache.get(sub.region);
    if (!content) {
      content = await buildDigest(sub.region, now);
      cache.set(sub.region, content);
    }
    if (content.events.length + content.picks.length === 0) {
      report.empty++;
      continue;
    }
    const manage = manageUrl(sub.contact_id, lang);
    const dateLabel = formatDate(range.from, lang);
    const { html, text } = await renderEmail(
      <DigestEmail
        lang={lang}
        dateLabel={dateLabel}
        regionLabel={t(lang).regions[sub.region]}
        picks={content.picks.map((e) => toEmail(e, lang, now))}
        events={content.events.map((e) => toEmail(e, lang, now))}
        seeAllUrl={absoluteUrl(localize("/vidburdir?hvenaer=helgin", lang))}
        manageUrl={manage}
      />,
    );
    const r = await sendEmail({ to: sub.email, subject: emailCopy(lang).digestSubject(dateLabel), html, text, kind: "digest", dedupeKey: `digest:${weekendKey}:${sub.contact_id}`, unsubscribeUrl: manage });
    if (r.status === "duplicate") report.duplicates++;
    else report.sent++;
  }
  return report;
}
