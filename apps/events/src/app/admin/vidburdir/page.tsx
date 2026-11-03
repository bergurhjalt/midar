import { Search } from "lucide-react";
import Link from "next/link";
import { AdminTitle, Notice, Table, TextInput } from "@/components/admin/forms";
import { Badge, ButtonLink } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/time";
import { adminListEvents } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Viðburðir" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const STATUS: Record<string, { label: string; tone: "neutral" | "accent" | "solid" | "success" }> = {
  scheduled: { label: "Á dagskrá", tone: "success" },
  postponed: { label: "Frestað", tone: "accent" },
  cancelled: { label: "Aflýst", tone: "solid" },
  sold_out: { label: "Uppselt", tone: "solid" },
};

export default async function AdminEvents({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Number(sp.sida) || 1);
  const result = await adminListEvents(q || undefined, page);
  const link = (p: number) => `/admin/vidburdir?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { sida: String(p) } : {}) })}`;

  return (
    <>
      <AdminTitle actions={<ButtonLink href="/admin/vidburdir/nyr">Nýr viðburður</ButtonLink>}>Viðburðir</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <form action="/admin/vidburdir" method="get" role="search" className="mb-4 flex max-w-md gap-2">
        <div className="relative flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <TextInput name="q" type="search" defaultValue={q} placeholder="Leita í titlum" className="w-full pl-10" aria-label="Leita í titlum" />
        </div>
      </form>
      <Table>
        <thead>
          <tr>
            <th>Titill</th>
            <th>Staður</th>
            <th>Næst</th>
            <th>Á dagskrá</th>
            <th>Staða</th>
            <th>Uppruni</th>
          </tr>
        </thead>
        <tbody>
          {result.items.map((ev) => {
            const st = STATUS[ev.status] ?? STATUS.scheduled!;
            return (
              <tr key={ev.id}>
                <td>
                  <Link href={`/admin/vidburdir/${ev.id}`} className="font-semibold hover:underline">
                    {ev.title}
                  </Link>
                </td>
                <td className="text-muted">{ev.venueName ?? "–"}</td>
                <td className="whitespace-nowrap">{ev.nextStart ? `${formatDay(ev.nextStart)} ${formatTime(ev.nextStart)}` : <span className="text-muted">–</span>}</td>
                <td>{ev.upcoming}</td>
                <td>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </td>
                <td className="text-muted">{ev.sourceNames ?? "handvirkt"}</td>
              </tr>
            );
          })}
          {result.items.length === 0 ? (
            <tr>
              <td colSpan={6} className="text-muted">
                Enginn viðburður fannst.
              </td>
            </tr>
          ) : null}
        </tbody>
      </Table>
      {page > 1 || result.hasMore ? (
        <nav aria-label="Síður" className="mt-6 flex justify-between">
          {page > 1 ? <ButtonLink variant="secondary" size="sm" href={link(page - 1)}>Fyrri</ButtonLink> : <span />}
          {result.hasMore ? <ButtonLink variant="secondary" size="sm" href={link(page + 1)}>Næsta</ButtonLink> : null}
        </nav>
      ) : null}
    </>
  );
}
