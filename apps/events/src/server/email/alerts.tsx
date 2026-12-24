import "server-only";
import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { AlertEmail, emailCopy } from "@/emails/templates";
import { localize, type Lang } from "@/lib/i18n";
import { isLang } from "@/lib/locale";
import { absoluteUrl } from "@/lib/site";
import { formatWhen } from "@/lib/time";
import { formatPrice } from "@/lib/format";
import { manageUrl, renderEmail, sendEmail } from "./subscriptions";

type Row = {
  follow_id: string;
  contact_id: string;
  email: string;
  locale: string;
  target_name: string;
  event_id: string;
  slug: string;
  title: string;
  title_en: string | null;
  image_url: string | null;
  venue: string | null;
  next_start: string;
  next_all_day: boolean | null;
  price_min: number | null;
  price_max: number | null;
  is_free: boolean;
};

export type AlertReport = { contacts: number; events: number; sent: number };

/**
 * "Something new from what you follow went on sale": for each confirmed follow, upcoming events
 * of that venue, category or organizer whose sale opened (first on_sale_at, or when we first saw
 * the event if it was already on sale) after the follow's `notified_until`. One email per
 * contact, then `notified_until` moves to now. Run daily by cron.
 */
export async function sendAlerts(now = new Date()): Promise<AlertReport> {
  const db = getDb();
  const r = await db.execute<Row>(sql`
    with sale as (
      -- Sale opened at on_sale_at, or when we first saw it if it was already on sale; a future on_sale_at waits.
      select e.id, greatest(min(o.on_sale_at), max(e.created_at)) as opened, min(o.starts_at) as next_start, (array_agg(o.all_day order by o.starts_at))[1] as next_all_day,
        min(coalesce(o.price_min, e.price_min)) as price_min, max(coalesce(o.price_max, e.price_max)) as price_max
      from events e join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now}
      where e.status <> 'cancelled' and not e.is_seed
      group by e.id
    )
    select f.id as follow_id, c.id as contact_id, c.email, c.locale,
      coalesce(v.name, cat.name, org.name) as target_name,
      e.id as event_id, e.slug, e.title, e.title_en, e.image_url, ev.name as venue, s.next_start::text, s.next_all_day, s.price_min, s.price_max, e.is_free
    from follows f
    join email_contacts c on c.id = f.contact_id and c.unsubscribed_at is null and c.confirmed_at is not null
    left join venues v on f.kind = 'venue' and v.id = f.target_id
    left join categories cat on f.kind = 'category' and cat.id = f.target_id
    left join organizers org on f.kind = 'organizer' and org.id = f.target_id
    join events e on (
      (f.kind = 'venue' and (e.venue_id = f.target_id or exists (select 1 from event_occurrences o2 where o2.event_id = e.id and o2.venue_id = f.target_id)))
      or (f.kind = 'organizer' and e.organizer_id = f.target_id)
      or (f.kind = 'category' and exists (select 1 from event_categories ec where ec.event_id = e.id and ec.category_id = f.target_id))
    )
    join sale s on s.id = e.id and s.opened > f.notified_until and s.opened <= ${now}
    left join venues ev on ev.id = e.venue_id
    where f.confirmed_at is not null
    order by c.id, target_name, s.next_start
    limit 5000`);

  const byContact = new Map<string, Row[]>();
  for (const row of r.rows) byContact.set(row.contact_id, [...(byContact.get(row.contact_id) ?? []), row]);
  const report: AlertReport = { contacts: byContact.size, events: 0, sent: 0 };
  for (const [contactId, rows] of byContact) {
    const lang: Lang = isLang(rows[0]!.locale) ? rows[0]!.locale : "is";
    const groups = new Map<string, Map<string, Row>>();
    for (const row of rows) {
      const g = groups.get(row.target_name) ?? new Map<string, Row>();
      g.set(row.event_id, row);
      groups.set(row.target_name, g);
    }
    const payload = [...groups].map(([name, evs]) => ({
      name,
      events: [...evs.values()].slice(0, 6).map((e) => ({
        title: lang === "en" && e.title_en ? e.title_en : e.title,
        url: absoluteUrl(localize(`/vidburdir/${e.slug}`, lang)),
        when: formatWhen(new Date(e.next_start), now, lang, e.next_all_day === true),
        place: e.venue,
        price: formatPrice(e.price_min, e.price_max, e.is_free, lang),
        imageUrl: e.image_url,
      })),
    }));
    const n = payload.reduce((a, g) => a + g.events.length, 0);
    report.events += n;
    const manage = manageUrl(contactId, lang);
    const { html, text } = await renderEmail(<AlertEmail lang={lang} groups={payload} manageUrl={manage} />);
    const res = await sendEmail({ to: rows[0]!.email, subject: emailCopy(lang).alertSubject(n), html, text, kind: "alert", dedupeKey: `alert:${contactId}:${now.toISOString().slice(0, 13)}`, unsubscribeUrl: manage });
    if (res.status !== "duplicate") report.sent++;
    const ids = [...new Set(rows.map((x) => x.follow_id))];
    await db.execute(sql`update follows set notified_until = ${now} where id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`);
  }
  return report;
}
