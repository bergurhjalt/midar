"use client";

import { useLang } from "@/components/lang";
import { ButtonLink, Container, EmptyState } from "@/components/ui";

export default function EventNotFound() {
  const en = useLang() === "en";
  return (
    <Container className="pt-16">
      <EmptyState title={en ? "Event not found" : "Þessi viðburður fannst ekki"}>
        {en ? "It may have been taken off the programme." : "Hann gæti hafa verið tekinn af dagskrá."}
        <div className="mt-6">
          <ButtonLink href="/vidburdir">{en ? "See all events" : "Skoða alla viðburði"}</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
