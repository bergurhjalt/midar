import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminTitle, Notice } from "@/components/admin/forms";
import { VenueForm } from "@/components/admin/place-forms";
import { buttonClass } from "@/components/ui";
import { adminGetVenue } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const v = z.uuid().safeParse(id).success ? await adminGetVenue(id) : null;
  return { title: v ? v.name : "Staður" };
}

export default async function EditVenue({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [venue, sp] = await Promise.all([adminGetVenue(id), searchParams]);
  if (!venue) notFound();
  return (
    <>
      <p className="mb-2 text-sm text-muted">
        <Link href="/admin/stadir" className="hover:underline">
          Staðir
        </Link>{" "}
        /
      </p>
      <AdminTitle
        actions={
          <Link href={`/stadir/${venue.slug}`} target="_blank" className={buttonClass("secondary", "sm")}>
            Skoða á vefnum <ExternalLink aria-hidden className="size-3.5" />
          </Link>
        }
      >
        {venue.name}
      </AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <VenueForm venue={venue} />
    </>
  );
}
