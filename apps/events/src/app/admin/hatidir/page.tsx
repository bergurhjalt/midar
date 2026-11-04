import Link from "next/link";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { FestivalForm } from "@/components/admin/festival-form";
import { requireAdmin } from "@/server/admin/require";
import { listFestivals } from "@/server/data/festivals";

export const metadata = { title: "Hátíðir" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminFestivalsPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const items = await listFestivals();
  return (
    <>
      <AdminTitle>Hátíðir</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <Table className="mb-10">
        <thead>
          <tr>
            <th>Hátíð</th>
            <th>Dagar</th>
            <th>Viðburðir</th>
          </tr>
        </thead>
        <tbody>
          {items.map((f) => (
            <tr key={f.id}>
              <td>
                <Link href={`/admin/hatidir/${f.id}`} className="font-semibold hover:underline">
                  {f.name}
                </Link>
              </td>
              <td>
                {f.startsOn} – {f.endsOn}
              </td>
              <td>{f.eventCount}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <h2 className="mb-3 font-display text-xl font-bold">Ný hátíð</h2>
      <FestivalForm />
    </>
  );
}
