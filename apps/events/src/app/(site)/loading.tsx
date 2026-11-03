import { EventRailSkeleton } from "@/components/event-rail";
import { Container } from "@/components/ui";

export default function Loading() {
  return (
    <Container aria-busy="true">
      <span className="sr-only">Hleð</span>
      <div className="pt-8 sm:pt-14">
        <div className="h-12 w-2/3 animate-pulse rounded-lg bg-surface-2 sm:h-16" />
        <div className="mt-4 h-5 w-1/2 animate-pulse rounded bg-surface-2" />
        <div className="mt-6 flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-9 w-24 animate-pulse rounded-full bg-surface-2" />
          ))}
        </div>
      </div>
      <EventRailSkeleton />
      <EventRailSkeleton />
    </Container>
  );
}
