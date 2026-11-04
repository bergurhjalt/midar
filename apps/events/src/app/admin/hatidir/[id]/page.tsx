import { festivals, getDb } from "@midar/db";
import { eq, sql } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTitle, Notice, Table, TextInput } from "@/components/admin/forms";
import { FestivalForm } from "@/components/admin/festival-form";
import { Badge, Button, buttonClass } from "@/components/ui";
import { autoLinkFestivalAction, linkFestivalEventAction, toggleOffVenueAction, unlinkFestivalEventAction } from "@/server/admin/retention-actions";
import { requireAdmin } from "@/server/admin/require";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminFestivalPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = getDb();
  const [f] = await db.select().from(festivals).where(eq(festivals.id, id)).limit(1);
  if (!f) notFound();
  const linked = await db.execute<{ id: string; slug: string; title: string; venue: string | null; first: string | null; off_venue: boolean }>(sql`
    select e.id, e.slug, e.title, v.name as venue, fe.off_venue,
      (select min(o.starts_at)::text from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${f.startsOn}::date - 1) as first
    from festival_events fe join events e on e.id = fe.event_id left join venues v on v.id = e.venue_id
    where fe.festival_id = ${id} order by first nulls last, e.title`);
  const hidden = <input type="hidden" name="id" value={id} />;
  return (
    <>
      <AdminTitle
        actions={
          <Link href={`/hatidir/${f.slug}`} target="_blank" className={buttonClass("secondary", "sm")}>
            Skoða á vefnum <ExternalLink aria-hidden className="size-3.5" />
          </Link>
        }
      >
        {f.name}
      </AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <FestivalForm festival={f} />

      <section className="mt-12" aria-labelledby="tengdir">
        <h2 id="tengdir" className="mb-3 font-display text-xl font-bold">
          Tengdir viðburðir ({linked.rows.length})
        </h2>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <form action={autoLinkFestivalAction}>
            {hidden}
            <Button variant="secondary" size="sm" disabled={!f.matchPattern}>
              Tengja sjálfkrafa eftir mynstri
            </Button>
          </form>
          <form action={linkFestivalEventAction} className="flex flex-wrap items-center gap-2">
            {hidden}
            <TextInput name="event" placeholder="slóð viðburðar eða /vidburdir/…" className="w-80" required />
            <label className="inline-flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="offVenue" value="1" /> off-venue
            </label>
            <Button size="sm">Tengja</Button>
          </form>
        </div>
        <Table>
          <thead>
            <tr>
              <th>Viðburður</th>
              <th>Staður</th>
              <th>Fyrst</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {linked.rows.map((e) => (
              <tr key={e.id}>
                <td>
                  <Link href={`/admin/vidburdir/${e.id}`} className="font-semibold hover:underline">
                    {e.title}
                  </Link>{" "}
                  {e.off_venue ? <Badge>off-venue</Badge> : null}
                </td>
                <td>{e.venue}</td>
                <td className="whitespace-nowrap text-sm">{e.first?.slice(0, 16) ?? "–"}</td>
                <td className="flex gap-2">
                  <form action={toggleOffVenueAction}>
                    {hidden}
                    <input type="hidden" name="eventId" value={e.id} />
                    <Button variant="ghost" size="sm">
                      {e.off_venue ? "Ekki off-venue" : "Off-venue"}
                    </Button>
                  </form>
                  <form action={unlinkFestivalEventAction}>
                    {hidden}
                    <input type="hidden" name="eventId" value={e.id} />
                    <Button variant="ghost" size="sm">
                      Fjarlægja
                    </Button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
    </>
  );
}
