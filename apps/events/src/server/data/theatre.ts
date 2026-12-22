import "server-only";
import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { pictureFrom, type Picture } from "@/lib/images";
import { hideSeedEvents } from "@/lib/seed";

/**
 * /leikhus: every production with all its dates, grouped by theatre. A production is an event in
 * the Leikhús category; its dates are the upcoming occurrences.
 */
export type Production = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  picture: Picture | null;
  venueId: string | null;
  venueName: string | null;
  venueSlug: string | null;
  city: string | null;
  dates: Date[];
  /** Dates above that are all-day (epoch ms): no clock time is shown for them. */
  untimed: number[];
  soldOutDates: number;
  priceMin: number | null;
  isFree: boolean;
  importance: number;
  categorySlug: string | null;
  kind: string;
};

type Row = {
  id: string;
  slug: string;
  title: string;
  title_en: string | null;
  picture: Record<string, unknown> | null;
  venue_id: string | null;
  venue_name: string | null;
  venue_slug: string | null;
  city: string | null;
  dates: string[];
  untimed: string[] | null;
  sold_out: number;
  price_min: number | null;
  is_free: boolean;
  importance: number;
  category_slug: string | null;
  kind: string;
};

export async function listProductions(opts: { venue?: string; category?: string; now?: Date } = {}): Promise<Production[]> {
  const now = opts.now ?? new Date();
  const category = opts.category ?? "leikhus";
  const r = await getDb().execute<Row>(sql`
    select e.id, e.slug, e.title, e.title_en,
      (select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url) from images i where i.id = e.image_id and i.status = 'ok') as picture,
      v.id as venue_id, case when v.is_placeholder then v.address else v.name end as venue_name, case when v.is_placeholder then null else v.slug end as venue_slug, v.city,
      array_agg(o.starts_at::text order by o.starts_at) as dates,
      array_agg(o.starts_at::text order by o.starts_at) filter (where o.all_day) as untimed,
      count(*) filter (where o.sold_out)::int as sold_out,
      min(coalesce(o.price_min, e.price_min)) as price_min, e.is_free, e.importance, e.kind::text as kind,
      (select c.slug from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = e.id order by c.sort_order limit 1) as category_slug
    from events e
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now}
    left join venues v on v.id = e.venue_id
    where e.status <> 'cancelled' ${hideSeedEvents() ? sql`and not e.is_seed` : sql``}
      and exists (select 1 from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = e.id and c.slug = ${category})
      and e.kind in ('event', 'exhibition')
      ${opts.venue ? sql`and v.slug = ${opts.venue}` : sql``}
    group by e.id, v.id
    order by e.importance desc, min(o.starts_at)`);
  return r.rows.map((x) => ({
    id: x.id,
    slug: x.slug,
    title: x.title,
    titleEn: x.title_en,
    picture: pictureFrom(x.picture as never),
    venueId: x.venue_id,
    venueName: x.venue_name,
    venueSlug: x.venue_slug,
    city: x.city,
    dates: (x.dates ?? []).map((d) => new Date(d)),
    untimed: (x.untimed ?? []).map((d) => new Date(d).getTime()),
    soldOutDates: x.sold_out,
    priceMin: x.price_min,
    isFree: x.is_free,
    importance: x.importance,
    categorySlug: x.category_slug,
    kind: x.kind,
  }));
}

/** Theatres (venues) with a production on, busiest first. */
export async function listTheatres(now = new Date()): Promise<{ slug: string; name: string; city: string | null; productions: number }[]> {
  const r = await getDb().execute<{ slug: string; name: string; city: string | null; productions: number }>(sql`
    select v.slug, v.name, v.city, count(distinct e.id)::int as productions
    from events e join venues v on v.id = e.venue_id and not v.is_placeholder
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now}
    where e.status <> 'cancelled' and exists (select 1 from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = e.id and c.slug = 'leikhus')
    group by v.id order by 4 desc, v.name limit 30`);
  return r.rows;
}
