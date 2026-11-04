import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminTitle } from "@/components/admin/forms";
import { Badge } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/time";
import { getRun } from "@/server/admin/ingest-data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Keyrsla" };

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const run = await getRun(id);
  if (!run) notFound();
  const stats: [string, number][] = [
    ["Sótt", run.fetched],
    ["Ný", run.created],
    ["Uppfærð", run.updated],
    ["Óbreytt", run.skipped],
    ["Mistókust", run.failed],
    ["Afboðaðar dags.", run.cancelled],
    ["Sameinað", run.merged],
    ["HTTP-köll", run.requests],
  ];
  return (
    <>
      <p className="mb-2 text-sm text-muted">
        <Link href="/admin/innlestur" className="hover:underline">
          Innlestur
        </Link>{" "}
        /
      </p>
      <AdminTitle
        actions={run.status === "ok" ? <Badge tone="success">Tókst</Badge> : run.status === "failed" ? <Badge tone="solid">Mistókst</Badge> : <Badge tone="accent">Í gangi</Badge>}
      >
        {run.sourceName}
      </AdminTitle>
      <p className="mb-6 text-sm text-muted">
        Hófst {formatDay(run.startedAt)} kl. {formatTime(run.startedAt)}
        {run.finishedAt ? `, lauk kl. ${formatTime(run.finishedAt)} (${Math.max(1, Math.round((run.finishedAt.getTime() - run.startedAt.getTime()) / 1000))} s)` : ""} · ræst með {run.trigger}
      </p>
      {run.error ? <p className="mb-6 rounded-xl border border-accent bg-accent-soft px-4 py-3 text-sm font-medium text-accent-soft-fg">{run.error}</p> : null}
      <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, n]) => (
          <div key={label} className="rounded-2xl border border-border bg-surface p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 font-display text-xl font-bold">Skrá</h2>
      <pre className="overflow-x-auto rounded-2xl border border-border bg-surface p-4 text-xs leading-relaxed">{run.log.length ? run.log.join("\n") : "Engar línur."}</pre>
    </>
  );
}
