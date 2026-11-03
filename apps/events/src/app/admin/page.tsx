import Link from "next/link";
import { AdminTitle, Table } from "@/components/admin/forms";
import { ButtonLink } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/time";
import { adminCounts } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Yfirlit" };

const STATS: { key: "events" | "upcoming" | "venues" | "organizers" | "saves"; label: string; href?: string }[] = [
  { key: "events", label: "Viðburðir", href: "/admin/vidburdir" },
  { key: "upcoming", label: "Dagsetningar á dagskrá" },
  { key: "venues", label: "Staðir", href: "/admin/stadir" },
  { key: "organizers", label: "Skipuleggjendur", href: "/admin/skipuleggjendur" },
  { key: "saves", label: "Vistanir" },
];

export default async function AdminHome() {
  await requireAdmin();
  const counts = await adminCounts();
  return (
    <>
      <AdminTitle actions={<ButtonLink href="/admin/vidburdir/nyr">Nýr viðburður</ButtonLink>}>Yfirlit</AdminTitle>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {STATS.map((s) => {
          const body = (
            <>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{s.label}</dt>
              <dd className="mt-1 font-display text-3xl font-bold">{counts[s.key]}</dd>
            </>
          );
          return (
            <div key={s.key} className="rounded-2xl border border-border bg-surface p-5">
              {s.href ? <Link href={s.href}>{body}</Link> : body}
            </div>
          );
        })}
      </dl>

      <h2 className="mb-3 mt-10 font-display text-xl font-bold">Uppruni gagna</h2>
      <Table>
        <thead>
          <tr>
            <th>Uppruni</th>
            <th>Viðburðir</th>
            <th>Staðir</th>
            <th>Síðast séð</th>
          </tr>
        </thead>
        <tbody>
          {counts.bySource.map((s) => (
            <tr key={s.sourceName}>
              <td className="font-medium">{s.sourceName}</td>
              <td>{s.events}</td>
              <td>{s.venues}</td>
              <td className="text-muted">
                {s.lastSeenAt ? `${formatDay(s.lastSeenAt)} kl. ${formatTime(s.lastSeenAt)}` : "–"}
              </td>
            </tr>
          ))}
          {counts.bySource.length === 0 ? (
            <tr>
              <td colSpan={4} className="text-muted">
                Engin innlesin gögn.
              </td>
            </tr>
          ) : null}
        </tbody>
      </Table>
      <p className="mt-3 text-sm text-muted">
        Viðburðir sem koma úr innlestri eru uppfærðir við næsta innlestur. Breytingar hér á slíkum viðburðum geta því verið skrifaðar yfir.
        Viðburðir sem eru stofnaðir hér eru án uppruna og haldast óbreyttir.
      </p>
    </>
  );
}
