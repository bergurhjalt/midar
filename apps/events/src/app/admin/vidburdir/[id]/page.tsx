import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { EventForm } from "@/components/admin/event-form";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { OccurrenceForm } from "@/components/admin/occurrence-form";
import { Badge, buttonClass } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { formatDay, formatTime } from "@/lib/time";
import { deleteEventAction, deleteOccurrenceAction } from "@/server/admin/actions";
import { togglePinAction } from "@/server/admin/retention-actions";
import { unlockEventAction } from "@/server/admin/ingest-actions";
import { adminGetEvent, adminListCategories, adminListOrganizers, adminListVenues } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const ev = z.uuid().safeParse(id).success ? await adminGetEvent(id) : null;
  return { title: ev ? ev.event.title : "Viðburður" };
}

export default async function EditEvent({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const sp = await searchParams;
  const [ev, categories, venues, organizers] = await Promise.all([adminGetEvent(id), adminListCategories(), adminListVenues(), adminListOrganizers()]);
  if (!ev) notFound();
  const editing = typeof sp.occ === "string" ? ev.occurrences.find((o) => o.id === sp.occ) : undefined;
  const now = ev.now.getTime();

  return (
    <>
      <p className="mb-2 text-sm text-muted">
        <Link href="/admin/vidburdir" className="hover:underline">
          Viðburðir
        </Link>{" "}
        /
      </p>
      <AdminTitle
        actions={
          <div className="flex gap-2">
            <form action={togglePinAction}>
              <input type="hidden" name="id" value={ev.event.id} />
              <input type="hidden" name="pin" value={ev.event.pinnedAt ? "0" : "1"} />
              <button type="submit" className={buttonClass(ev.event.pinnedAt ? "primary" : "secondary", "sm")} aria-pressed={Boolean(ev.event.pinnedAt)}>
                {ev.event.pinnedAt ? "★ Val ritstjórnar" : "☆ Festa á forsíðu"}
              </button>
            </form>
            <Link href={`/vidburdir/${ev.event.slug}`} target="_blank" className={buttonClass("secondary", "sm")}>
              Skoða á vefnum <ExternalLink aria-hidden className="size-3.5" />
            </Link>
          </div>
        }
      >
        {ev.event.title}
      </AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />

      {ev.sources.length ? (
        <div className="mb-6 rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm">
          <p>
            Innlesinn frá{" "}
            <strong>
              {ev.sources.map((s, i) => (
                <span key={s.sourceName + s.externalId}>
                  {i ? ", " : ""}
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                      {s.sourceName}
                    </a>
                  ) : (
                    s.sourceName
                  )}
                </span>
              ))}
            </strong>
            . Reitir sem þú breytir hér læsast og innlestur skrifar ekki yfir þá aftur.
            {ev.event.isSeed ? (
              <>
                {" "}
                <Badge tone="neutral">Prufugögn</Badge>
              </>
            ) : null}
          </p>
          {ev.event.lockedFields.length ? (
            <form action={unlockEventAction} className="mt-2 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={ev.event.id} />
              <span>
                Læstir reitir: <strong>{ev.event.lockedFields.join(", ")}</strong>
              </span>
              <ConfirmSubmit confirm="Aflétta læsingum? Næsti innlestur má þá skrifa yfir þessa reiti." className={buttonClass("ghost", "sm")}>
                Aflétta læsingum
              </ConfirmSubmit>
            </form>
          ) : null}
        </div>
      ) : null}

      <EventForm event={ev.event} categorySlugs={ev.categorySlugs} categories={categories} venues={venues} organizers={organizers} />

      <section className="mt-12" aria-labelledby="dags">
        <h2 id="dags" className="mb-3 font-display text-xl font-bold">
          Dagsetningar
        </h2>
        <Table className="mb-6">
          <thead>
            <tr>
              <th>Hvenær</th>
              <th>Staður</th>
              <th>Verð</th>
              <th>Staða</th>
              <th>Í sölu</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ev.occurrences.map((o) => {
              const past = o.startsAt.getTime() < now;
              return (
                <tr key={o.id} className={past ? "text-muted" : undefined}>
                  <td className="whitespace-nowrap">
                    {formatDay(o.startsAt)} {formatTime(o.startsAt)}
                    {past ? <span className="ml-2 text-xs">liðið</span> : null}
                  </td>
                  <td>{o.venueName ?? <span className="text-muted">sami</span>}</td>
                  <td>{formatPrice(o.priceMin, o.priceMax) ?? "–"}</td>
                  <td className="space-x-1">
                    {o.status === "cancelled" ? <Badge tone="solid">Aflýst</Badge> : o.status === "postponed" ? <Badge tone="accent">Frestað</Badge> : <Badge tone="success">Á dagskrá</Badge>}
                    {o.soldOut ? <Badge tone="solid">Uppselt</Badge> : null}
                  </td>
                  <td className="whitespace-nowrap">{o.onSaleAt ? `${formatDay(o.onSaleAt)}${o.onSaleAt.getTime() > now ? " (opnar)" : ""}` : "–"}</td>
                  <td className="whitespace-nowrap text-right">
                    <Link href={`/admin/vidburdir/${ev.event.id}?occ=${o.id}#dags`} className={buttonClass("ghost", "sm")}>
                      Breyta
                    </Link>
                    <form action={deleteOccurrenceAction} className="inline">
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="eventId" value={ev.event.id} />
                      <ConfirmSubmit confirm="Eyða þessari dagsetningu?">Eyða</ConfirmSubmit>
                    </form>
                  </td>
                </tr>
              );
            })}
            {ev.occurrences.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-muted">
                  Engar dagsetningar. Viðburðurinn birtist ekki á vefnum fyrr en ein er skráð.
                </td>
              </tr>
            ) : null}
          </tbody>
        </Table>
        <OccurrenceForm key={editing?.id ?? "new"} eventId={ev.event.id} occurrence={editing} venues={venues} />
      </section>

      <section className="mt-12 rounded-2xl border border-dashed border-accent/50 p-5" aria-labelledby="eyda">
        <h2 id="eyda" className="font-display text-lg font-bold">
          Eyða viðburði
        </h2>
        <p className="mt-1 text-sm text-muted">Eyðir viðburðinum, öllum dagsetningum, flokkatengingum, upprunafærslum og vistunum. Ekki hægt að afturkalla.</p>
        <form action={deleteEventAction} className="mt-3">
          <input type="hidden" name="id" value={ev.event.id} />
          <ConfirmSubmit confirm={`Eyða „${ev.event.title}“ endanlega?`} className={buttonClass("secondary", "sm", "border-accent text-accent")}>
            Eyða viðburði
          </ConfirmSubmit>
        </form>
      </section>
    </>
  );
}
