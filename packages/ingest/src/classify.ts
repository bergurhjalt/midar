import { getDb, type Database } from "@midar/db";
import { sql } from "drizzle-orm";

/**
 * Which kind of listing each event is, from its showings. Films and matches are set by their
 * adapters and never changed here; admin-locked kinds ("kind" in locked_fields) are left alone.
 *
 *   exhibition  category Sýningar and (span ≥ 14 days or ≥ 10 showings), or any event whose
 *               showings are all-day (all_day: a date with no clock time) on ≥ 7 days, such as a run
 *   programme   ≥ 5 showings over ≥ 21 days, same weekday and time on most of them, not ticketed
 *               (library drop-ins, open workshops, weekly story time)
 *   event       everything else
 *
 * Exhibitions and programmes get range_start / range_end (the first day listed, and the last day
 * listed or the run's last day when a run marker carries it in ends_at) and
 * programmes a human cadence ("Vikulega, mið. kl. 17:00"), so cards can say "Opið til 14. des."
 * instead of a fake clock time. Recomputed after every ingest run.
 */
export async function classifyEvents(db: Database = getDb()): Promise<{ updated: number }> {
  const r = await db.execute(sql`
    with occ as (
      select o.event_id,
        count(*) as n,
        min(o.starts_at) as first_at,
        max(o.starts_at) as last_at,
        max(coalesce(o.ends_at, o.starts_at)) as last_end,
        extract(epoch from (max(o.starts_at) - min(o.starts_at))) / 86400 as span_days,
        bool_and(o.all_day) as all_day,
        count(distinct o.starts_at::date) as days,
        -- most common weekday and time of day, and how many showings share them
        mode() within group (order by extract(dow from o.starts_at)) as dow,
        mode() within group (order by o.starts_at::time) as tod,
        bool_or(o.ticket_url is not null or coalesce(o.price_max, 0) > 0) as ticketed
      from event_occurrences o
      where o.status <> 'cancelled' and o.starts_at >= now() - interval '1 day'
      group by o.event_id
    ),
    same as (
      select o.event_id, count(*) as n_same
      from event_occurrences o join occ on occ.event_id = o.event_id
      where o.status <> 'cancelled' and o.starts_at >= now() - interval '1 day'
        and extract(dow from o.starts_at) = occ.dow and o.starts_at::time = occ.tod
      group by o.event_id
    ),
    f as (
      select e.id, e.kind as old_kind,
        exists (select 1 from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = e.id and c.slug = 'syningar') as exhibition_cat,
        occ.n, occ.span_days, occ.all_day, occ.days, occ.first_at, occ.last_end as last_at, occ.ticketed, occ.dow, occ.tod,
        coalesce(same.n_same, 0) as n_same,
        'kind' = any(e.locked_fields) as locked
      from events e
      join occ on occ.event_id = e.id
      left join same on same.event_id = e.id
      where e.kind not in ('film', 'match')
    ),
    decided as (
      select id, first_at, last_at, dow, tod, n, n_same, all_day,
        case
          when locked then old_kind
          when (exhibition_cat and (span_days >= 14 or n >= 10)) or (all_day and days >= 7) then 'exhibition'::event_kind
          when n >= 5 and span_days >= 21 and n_same >= greatest(3, n * 0.6) and not ticketed and not all_day then 'programme'::event_kind
          else 'event'::event_kind
        end as kind
      from f
    )
    update events e set
      kind = d.kind,
      range_start = case when d.kind in ('exhibition', 'programme') then d.first_at::date end,
      range_end = case when d.kind in ('exhibition', 'programme') then d.last_at::date end,
      recurrence = case when d.kind = 'programme' then
        'Vikulega, ' || (array['sun.', 'mán.', 'þri.', 'mið.', 'fim.', 'fös.', 'lau.'])[d.dow::int + 1] || ' kl. ' || to_char(d.tod, 'HH24:MI')
      end
    from decided d
    where d.id = e.id and (e.kind is distinct from d.kind
      or e.range_start is distinct from (case when d.kind in ('exhibition', 'programme') then d.first_at::date end)
      or e.range_end is distinct from (case when d.kind in ('exhibition', 'programme') then d.last_at::date end))`);
  return { updated: r.rowCount ?? 0 };
}

/**
 * A run (a date range with no times, see publishedSlots) gives one all-day marker per day. When another
 * source of the same event lists the real showings with clock times (tix next to Grapevine for one
 * play), the markers would say it is on every day, 24.12 and 25.12 included: they are cancelled. A
 * marker stays when one of its own sources also gave a timed showing (an exhibition with an opening).
 */
export async function retireRunDays(db: Database = getDb()): Promise<{ cancelled: number }> {
  const r = await db.execute(sql`
    update event_occurrences m set status = 'cancelled'
    where m.all_day and m.status <> 'cancelled' and m.starts_at > now() - interval '1 day'
      and exists (
        select 1 from event_occurrences t
        where t.event_id = m.event_id and not t.all_day and t.status <> 'cancelled' and t.starts_at > now() - interval '1 day')
      and not exists (
        select 1 from occurrence_sources ml
        join occurrence_sources tl on tl.source_name = ml.source_name
        join event_occurrences t on t.id = tl.occurrence_id
        where ml.occurrence_id = m.id and t.event_id = m.event_id and not t.all_day)`);
  return { cancelled: r.rowCount ?? 0 };
}

/**
 * Age limits from text, for the "aldur" filter: "18 ára aldurstakmark", "16+", "Bannað innan 12 ára",
 * "18 years and over". Only where no age is set yet and the kind is not film (films carry the cinema's rating).
 */
export async function detectAges(db: Database = getDb()): Promise<{ updated: number }> {
  const r = await db.execute(sql`
    with found as (
      select e.id,
        (regexp_match(coalesce(e.title, '') || ' ' || coalesce(e.description, ''),
          '(?:(\\d{2})\\s*(?:ára|ár|\\+|years?)\\s*(?:aldurstakmark|og eldri|and (?:over|older|up)|\\+)?|bannað innan\\s*(\\d{2})|aldurstakmark[:\\s]+(\\d{2})|(\\d{2})\\+)', 'i'))
          as m
      from events e
      where e.age_min is null and e.kind <> 'film'
        and (e.title ~* 'aldurstakmark|ára og eldri|bannað innan|\\d{2}\\+|years and (over|older)|18 ára|16 ára|20 ára' or e.description ~* 'aldurstakmark|ára og eldri|bannað innan|\\m\\d{2}\\+|years and (over|older)')
    )
    update events e set age_min = a.age
    from (select id, nullif(coalesce(m[1], m[2], m[3], m[4]), '')::int as age from found where m is not null) a
    where a.id = e.id and a.age between 6 and 25`);
  return { updated: r.rowCount ?? 0 };
}

/** Wheelchair access from text ("aðgengi fyrir hjólastóla", "wheelchair accessible"). Sets true only; unknown stays null. */
export async function detectAccessibility(db: Database = getDb()): Promise<{ updated: number }> {
  const r = await db.execute(sql`
    update events e set accessible = true
    where e.accessible is null
      and (coalesce(e.description, '') ~* 'hjólastól|aðgengi(legt)? fyrir (alla|fatlað|hreyfihamlað)|wheelchair|accessible for (all|wheelchair)|gott aðgengi')`);
  return { updated: r.rowCount ?? 0 };
}
