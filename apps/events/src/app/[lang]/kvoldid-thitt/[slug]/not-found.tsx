import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { headers } from "next/headers";

export default async function EveningNotFound() {
  const en = (await headers()).get("x-midar-lang") === "en";
  return (
    <Container className="pt-16">
      <EmptyState title={en ? "Event not found" : "Þessi viðburður fannst ekki"}>
        {en ? "The evening plan needs a published event." : "Kvöldplan þarf birtan viðburð."}
        <div className="mt-6">
          <ButtonLink href="/vidburdir">{en ? "See all events" : "Skoða alla viðburði"}</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
