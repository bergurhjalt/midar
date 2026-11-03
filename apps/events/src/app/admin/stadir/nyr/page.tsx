import { AdminTitle, Notice } from "@/components/admin/forms";
import { VenueForm } from "@/components/admin/place-forms";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Nýr staður" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewVenue({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  return (
    <>
      <AdminTitle>Nýr staður</AdminTitle>
      <Notice villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <VenueForm />
    </>
  );
}
