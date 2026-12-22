import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { Badge, Button } from "@/components/ui";
import { hideSeedEvents } from "@/lib/seed";
import { formatDay, formatTime } from "@/lib/time";
import { runSourceAction } from "@/server/admin/ingest-actions";
import { ingestOverview, recentRuns } from "@/server/admin/ingest-data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Innlestur" };
/** "Keyra núna" runs the adapter inside the request. */
export const maxDuration = 300;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const METHOD: Record<string, string> = { api: "API", rsc: "RSC-gögn", "wp-rest": "WP REST", jsonld: "JSON-LD", html: "HTML" };

function RunStatus({ status }: { status: "running" | "ok" | "failed" }) {
  if (status === "ok") return <Badge tone="success">Tókst</Badge>;
  if (status === "failed") return <Badge tone="solid">Mistókst</Badge>;
  return <Badge tone="accent">Í gangi</Badge>;
}

const when = (d: Date | null | undefined) => (d ? `${formatDay(d)} kl. ${formatTime(d)}` : "–");
const duration = (a: Date, b: Date | null) => (b ? `${Math.max(1, Math.round((b.getTime() - a.getTime()) / 1000))} s` : "…");

export default async function IngestPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const [overview, runs] = await Promise.all([ingestOverview(), recentRuns(30)]);
  const seedHidden = hideSeedEvents();

  return (
    <>
      <AdminTitle>Innlestur</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />

      <p className="mb-6 text-sm text-muted">
        Cron kallar á <code className="rounded bg-surface-2 px-1">/api/cron/ingest</code> á sex tíma fresti og keyrir alla uppruna í röð. „Keyra núna“ keyrir einn uppruna strax og
        bíður eftir niðurstöðu (allt að fjórar mínútur). Sjá <code className="rounded bg-surface-2 px-1">INGEST.md</code> um hvern uppruna.
      </p>

      <Table className="mb-10">
        <thead>
          <tr>
            <th>Uppruni</th>
            <th>Aðferð</th>
            <th>Í grunni</th>
            <th>Síðasta keyrsla</th>
            <th>Niðurstaða</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {overview.sources.map(({ adapter, events, upcoming, lastRun, lastOk }) => (
            <tr key={adapter.name}>
              <td className="max-w-xs">
                <div className="font-semibold">
                  <a href={adapter.homepage} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {adapter.label} <ExternalLink aria-hidden className="size-3" />
                  </a>
                </div>
                <div className="font-mono text-xs text-muted">{adapter.name}</div>
                <div className="mt-1 text-xs text-muted">{adapter.description}</div>
                {adapter.disabled ? <div className="mt-1 text-xs text-accent">{adapter.disabled}</div> : null}
              </td>
              <td>
                {adapter.disabled ? <Badge tone="solid">Óvirk</Badge> : <Badge tone="neutral">{METHOD[adapter.method] ?? adapter.method}</Badge>}
              </td>
              <td className="whitespace-nowrap">
                {events} viðb.
                <div className="text-xs text-muted">{upcoming} framundan</div>
              </td>
              <td className="whitespace-nowrap text-sm">
                {lastRun ? (
                  <>
                    <RunStatus status={lastRun.status} />
                    <div className="mt-1 text-xs text-muted">
                      {when(lastRun.startedAt)} · {duration(lastRun.startedAt, lastRun.finishedAt)} · {lastRun.trigger}
                    </div>
                    {lastRun.status !== "ok" && lastOk ? <div className="text-xs text-muted">Tókst síðast {when(lastOk)}</div> : null}
                  </>
                ) : (
                  <span className="text-muted">Aldrei keyrt</span>
                )}
              </td>
              <td className="text-sm">
                {lastRun ? (
                  <>
                    <span className="whitespace-nowrap">
                      {lastRun.created} ný · {lastRun.updated} uppf. · {lastRun.skipped} óbr. · <span className={lastRun.failed ? "font-semibold text-accent" : ""}>{lastRun.failed} mistókust</span>
                    </span>
                    <div className="text-xs text-muted">
                      {lastRun.cancelled} afboðaðar · {lastRun.merged} sameinaðar · {lastRun.requests} köll
                    </div>
                    {lastRun.error ? <div className="mt-1 max-w-xs text-xs text-accent">{lastRun.error}</div> : null}
                    <Link href={`/admin/innlestur/${lastRun.id}`} className="text-xs underline">
                      Skrá
                    </Link>
                  </>
                ) : (
                  "–"
                )}
              </td>
              <td className="text-right">
                {adapter.disabled ? null : (
                  <form action={runSourceAction}>
                    <input type="hidden" name="source" value={adapter.name} />
                    <Button type="submit" size="sm" variant="secondary" disabled={lastRun?.status === "running"}>
                      Keyra núna
                    </Button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <section className="mb-10 rounded-2xl border border-border bg-surface p-5 text-sm" aria-labelledby="seed">
        <h2 id="seed" className="font-display text-lg font-bold">
          Prufugögn
        </h2>
        <p className="mt-1 text-muted">
          {overview.seedEvents} viðburðir í grunninum eru úr þróunarseed (<code>is_seed</code>).{" "}
          {seedHidden ? (
            <>
              <strong className="text-fg">Þeir eru faldir</strong> á vefnum (<code>HIDE_SEED_EVENTS</code> er sett).
            </>
          ) : (
            <>
              Þeir <strong className="text-fg">birtast</strong> á vefnum. Settu <code>HIDE_SEED_EVENTS=1</code> í umhverfið til að fela þá þegar raungögn eru komin inn.
            </>
          )}
        </p>
      </section>

      <h2 className="mb-3 font-display text-xl font-bold">Nýlegar keyrslur</h2>
      <Table>
        <thead>
          <tr>
            <th>Hófst</th>
            <th>Uppruni</th>
            <th>Ræsing</th>
            <th>Staða</th>
            <th>Sótt</th>
            <th>Ný</th>
            <th>Uppf.</th>
            <th>Óbr.</th>
            <th>Mistókst</th>
            <th>Afboðað</th>
            <th>Sameinað</th>
            <th>Tími</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">
                <Link href={`/admin/innlestur/${r.id}`} className="hover:underline">
                  {when(r.startedAt)}
                </Link>
              </td>
              <td className="font-mono text-xs">{r.sourceName}</td>
              <td className="text-muted">{r.trigger}</td>
              <td>
                <RunStatus status={r.status} />
              </td>
              <td>{r.fetched}</td>
              <td>{r.created}</td>
              <td>{r.updated}</td>
              <td>{r.skipped}</td>
              <td className={r.failed ? "font-semibold text-accent" : ""}>{r.failed}</td>
              <td>{r.cancelled}</td>
              <td>{r.merged}</td>
              <td className="whitespace-nowrap text-muted">{duration(r.startedAt, r.finishedAt)}</td>
            </tr>
          ))}
          {runs.length === 0 ? (
            <tr>
              <td colSpan={12} className="text-muted">
                Engar keyrslur enn.
              </td>
            </tr>
          ) : null}
        </tbody>
      </Table>
    </>
  );
}
