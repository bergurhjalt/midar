import Link from "next/link";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { ButtonLink } from "@/components/ui";
import { adminListVenues } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Staðir" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminVenues({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const venues = await adminListVenues();
  return (
    <>
      <AdminTitle actions={<ButtonLink href="/admin/stadir/nyr">Nýr staður</ButtonLink>}>Staðir</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <Table>
        <thead>
          <tr>
            <th>Nafn</th>
            <th>Bær</th>
            <th>Á dagskrá</th>
            <th>Slug</th>
          </tr>
        </thead>
        <tbody>
          {venues.map((v) => (
            <tr key={v.id}>
              <td>
                <Link href={`/admin/stadir/${v.id}`} className="font-semibold hover:underline">
                  {v.name}
                </Link>
              </td>
              <td className="text-muted">{v.city ?? "–"}</td>
              <td>{v.upcoming}</td>
              <td className="font-mono text-xs text-muted">{v.slug}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
