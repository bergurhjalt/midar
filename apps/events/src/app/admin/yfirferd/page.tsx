import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminTitle, Notice, SelectInput, Table } from "@/components/admin/forms";
import { Badge, Button, buttonClass } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/time";
import { adminListVenues } from "@/server/admin/data";
import { approveVenueAction, mergeVenueAction, resolveDuplicateAction } from "@/server/admin/ingest-actions";
import { duplicatesForReview, venuesForReview } from "@/server/admin/ingest-data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Yfirferð" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ReviewPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const [newVenues, duplicates, allVenues] = await Promise.all([venuesForReview(), duplicatesForReview(), adminListVenues()]);
  const reviewIds = new Set(newVenues.map((v) => v.id));
  const targets = allVenues.filter((v) => !reviewIds.has(v.id));

  return (
    <>
      <AdminTitle>Yfirferð</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />

      <section aria-labelledby="stadir" className="mb-12">
        <h2 id="stadir" className="mb-1 font-display text-xl font-bold">
          Nýir staðir <span className="text-muted">({newVenues.length})</span>
        </h2>
        <p className="mb-3 text-sm text-muted">
          Innlestur bjó þessa staði til án þess að finna samsvörun. Samþykktu staðinn ef hann er nýr, eða sameinaðu við þann sem hann er í raun.
        </p>
        <Table>
          <thead>
            <tr>
              <th>Staður</th>
              <th>Heimilisfang</th>
              <th>Viðb.</th>
              <th>Uppruni</th>
              <th>Aðgerð</th>
            </tr>
          </thead>
          <tbody>
            {newVenues.map((v) => (
              <tr key={v.id}>
                <td>
                  <Link href={`/admin/stadir/${v.id}`} className="font-semibold hover:underline">
                    {v.name}
                  </Link>
                  {v.lat == null ? <div className="text-xs text-muted">engin hnit</div> : null}
                </td>
                <td className="text-sm text-muted">{[v.address, v.city].filter(Boolean).join(", ") || "–"}</td>
                <td>{v.events}</td>
                <td className="font-mono text-xs text-muted">{v.sourceNames ?? "–"}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={approveVenueAction}>
                      <input type="hidden" name="id" value={v.id} />
                      <Button type="submit" size="sm" variant="secondary">
                        Samþykkja
                      </Button>
                    </form>
                    <form action={mergeVenueAction} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={v.id} />
                      <SelectInput name="targetId" defaultValue={v.suggestion?.id ?? ""} className="h-9 max-w-56 py-1 text-xs" aria-label="Sameina við">
                        <option value="">Sameina við…</option>
                        {targets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                            {t.city ? ` (${t.city})` : ""}
                            {v.suggestion?.id === t.id ? ` – tillaga ${Math.round(v.suggestion.similarity * 100)}%` : ""}
                          </option>
                        ))}
                      </SelectInput>
                      <ConfirmSubmit confirm={`Sameina „${v.name}“ við valinn stað? Viðburðir færast yfir og þessi staður eyðist.`} className={buttonClass("ghost", "sm")}>
                        Sameina
                      </ConfirmSubmit>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {newVenues.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-muted">
                  Engir staðir bíða yfirferðar.
                </td>
              </tr>
            ) : null}
          </tbody>
        </Table>
      </section>

      <section aria-labelledby="tvitekningar">
        <h2 id="tvitekningar" className="mb-1 font-display text-xl font-bold">
          Mögulegar tvítekningar <span className="text-muted">({duplicates.length})</span>
        </h2>
        <p className="mb-3 text-sm text-muted">
          Sami viðburður frá tveimur upprunum? Sameining heldur einum viðburði (raungögn fram yfir seed, breyttur fram yfir óbreyttan, annars eldri) og færir dagsetningar, upprunafærslur og
          vistanir yfir á hann.
        </p>
        <div className="grid gap-4">
          {duplicates.map((d) => (
            <article key={d.id} className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="accent">{Math.round(d.score * 100)}% líkt</Badge>
                <span className="text-muted">{d.reason}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[d.a, d.b].map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-border p-4">
                    <Link href={`/admin/vidburdir/${ev.id}`} className="font-semibold hover:underline">
                      {ev.title}
                    </Link>
                    <div className="mt-1 text-sm text-muted">
                      {ev.venue ?? "Staður óþekktur"} · {ev.nextStart ? `${formatDay(ev.nextStart)} kl. ${formatTime(ev.nextStart)}` : "engin dagsetning framundan"}
                    </div>
                    <div className="mt-1 font-mono text-xs text-muted">{ev.sources ?? "handskráður"}</div>
                    <Link href={`/vidburdir/${ev.slug}`} target="_blank" className="mt-2 inline-flex items-center gap-1 text-xs underline">
                      Skoða <ExternalLink aria-hidden className="size-3" />
                    </Link>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <form action={resolveDuplicateAction}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="action" value="merge" />
                  <ConfirmSubmit confirm="Sameina þessa tvo viðburði í einn?" className={buttonClass("primary", "sm")}>
                    Sameina
                  </ConfirmSubmit>
                </form>
                <form action={resolveDuplicateAction}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="action" value="dismiss" />
                  <Button type="submit" size="sm" variant="secondary">
                    Ekki sama
                  </Button>
                </form>
              </div>
            </article>
          ))}
          {duplicates.length === 0 ? <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">Engar tvítekningar bíða.</p> : null}
        </div>
      </section>
    </>
  );
}
