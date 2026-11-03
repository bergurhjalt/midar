import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminTitle, Notice } from "@/components/admin/forms";
import { OrganizerForm } from "@/components/admin/place-forms";
import { adminGetOrganizer } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const o = z.uuid().safeParse(id).success ? await adminGetOrganizer(id) : null;
  return { title: o ? o.name : "Skipuleggjandi" };
}

export default async function EditOrganizer({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [organizer, sp] = await Promise.all([adminGetOrganizer(id), searchParams]);
  if (!organizer) notFound();
  return (
    <>
      <p className="mb-2 text-sm text-muted">
        <Link href="/admin/skipuleggjendur" className="hover:underline">
          Skipuleggjendur
        </Link>{" "}
        /
      </p>
      <AdminTitle>{organizer.name}</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <OrganizerForm organizer={organizer} />
    </>
  );
}
