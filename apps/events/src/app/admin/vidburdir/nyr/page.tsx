import { EventForm } from "@/components/admin/event-form";
import { AdminTitle, Notice } from "@/components/admin/forms";
import { adminListCategories, adminListOrganizers, adminListVenues } from "@/server/admin/data";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Nýr viðburður" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewEvent({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const [categories, venues, organizers] = await Promise.all([adminListCategories(), adminListVenues(), adminListOrganizers()]);
  return (
    <>
      <AdminTitle>Nýr viðburður</AdminTitle>
      <Notice villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <EventForm categories={categories} venues={venues} organizers={organizers} />
    </>
  );
}
