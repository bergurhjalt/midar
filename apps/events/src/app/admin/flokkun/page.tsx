import Link from "next/link";
import { AdminTitle, Notice, SelectInput, Table } from "@/components/admin/forms";
import { Button } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/time";
import { adminListCategories } from "@/server/admin/data";
import { setCategoryAction } from "@/server/admin/ingest-actions";
import { uncategorisedEvents } from "@/server/admin/ingest-data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Flokkun" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CategoriseQueue({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const [rows, categories] = await Promise.all([uncategorisedEvents(), adminListCategories()]);
  const share = rows.total ? (100 * rows.items.length) / rows.total : 0;
  return (
    <>
      <AdminTitle>Flokkun</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <p className="mb-6 text-sm text-muted">
        {rows.items.length} af {rows.total} viðburðum framundan ({share.toFixed(1)} %) fundu engan flokk í reglunum (heiti, flokkar upprunans, tegund staðar, lýsing). Flokkur sem er valinn hér
        læsist og innlestur breytir honum ekki.
      </p>
      <Table>
        <thead>
          <tr>
            <th>Viðburður</th>
            <th>Staður</th>
            <th>Næst</th>
            <th>Uppruni</th>
            <th>Flokkur</th>
          </tr>
        </thead>
        <tbody>
          {rows.items.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/admin/vidburdir/${r.id}`} className="font-semibold hover:underline">
                  {r.title}
                </Link>
              </td>
              <td className="text-sm text-muted">{r.venue ?? "–"}</td>
              <td className="whitespace-nowrap text-sm">{r.nextStart ? `${formatDay(r.nextStart)} ${formatTime(r.nextStart)}` : "–"}</td>
              <td className="font-mono text-xs text-muted">{r.sources ?? "handskráður"}</td>
              <td>
                <form action={setCategoryAction} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <SelectInput name="category" required defaultValue="" className="h-9 py-1 text-xs" aria-label={`Flokkur fyrir ${r.title}`}>
                    <option value="" disabled>
                      Veldu…
                    </option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </SelectInput>
                  <Button type="submit" size="sm" variant="secondary">
                    Vista
                  </Button>
                </form>
              </td>
            </tr>
          ))}
          {rows.items.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-muted">
                Allir viðburðir framundan eru í flokki.
              </td>
            </tr>
          ) : null}
        </tbody>
      </Table>
    </>
  );
}
