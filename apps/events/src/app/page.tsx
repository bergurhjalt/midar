import { getUpcomingEvents } from "@midar/db";
import { Container, EmptyState, EventRow, List, PageHeading } from "@/components/ui/legacy";

// "Næstu" fer eftir klukkunni, svo sótt við hverja beiðni (og build þarf ekki DB).
export const dynamic = "force-dynamic";

const dateFmt = new Intl.DateTimeFormat("is-IS", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Atlantic/Reykjavik",
});

const statusLabel = { postponed: "Frestað", sold_out: "Uppselt" } as const;

export default async function HomePage() {
  const upcoming = await getUpcomingEvents(20);

  return (
    <main className="py-10">
      <Container>
        <PageHeading sub="Næstu 20 viðburðir">Viðburðir</PageHeading>
        {upcoming.length === 0 ? (
          <EmptyState>Engir viðburðir á dagskrá.</EmptyState>
        ) : (
          <List>
            {upcoming.map((e) => (
              <EventRow
                key={e.occurrenceId}
                title={e.title}
                href={e.url}
                when={dateFmt.format(e.startsAt)}
                dateTime={e.startsAt.toISOString()}
                where={[e.venueName, e.venueCity].filter(Boolean).join(", ") || null}
                badge={e.status in statusLabel ? statusLabel[e.status as keyof typeof statusLabel] : null}
              />
            ))}
          </List>
        )}
      </Container>
    </main>
  );
}
