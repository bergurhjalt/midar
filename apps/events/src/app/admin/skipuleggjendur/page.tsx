import Link from "next/link";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { OrganizerForm } from "@/components/admin/place-forms";
import { adminListOrganizers } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Skipuleggjendur" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminOrganizers({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const organizers = await adminListOrganizers();
  return (
    <>
      <AdminTitle>Skipuleggjendur</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <Table className="mb-8">
        <thead>
          <tr>
            <th>Nafn</th>
            <th>Vefsíða</th>
            <th>Netfang</th>
            <th>Viðburðir</th>
          </tr>
        </thead>
        <tbody>
          {organizers.map((o) => (
            <tr key={o.id}>
              <td>
                <Link href={`/admin/skipuleggjendur/${o.id}`} className="font-semibold hover:underline">
                  {o.name}
                </Link>
              </td>
              <td className="text-muted">{o.url ?? "–"}</td>
              <td className="text-muted">{o.email ?? "–"}</td>
              <td>{o.events}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <section className="rounded-2xl border border-border bg-surface p-5" aria-labelledby="nyr">
        <h2 id="nyr" className="mb-4 font-display text-lg font-bold">
          Nýr skipuleggjandi
        </h2>
        <OrganizerForm compact />
      </section>
    </>
  );
}
