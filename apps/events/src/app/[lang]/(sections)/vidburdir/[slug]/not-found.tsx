"use client";

import { useLang } from "@/components/lang";
import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { say } from "@/lib/say";

export default function EventNotFound() {
  const lang = useLang();
  return (
    <Container className="pt-16">
      <EmptyState title={say(lang, "Þessi viðburður fannst ekki", "Event not found")}>
        {say(lang, "Hann gæti hafa verið tekinn af dagskrá.", "It may have been taken off the programme.")}
        <div className="mt-6">
          <ButtonLink href="/vidburdir">{say(lang, "Skoða alla viðburði", "See all events")}</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
