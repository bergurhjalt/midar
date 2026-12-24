import { toLang } from "@/lib/i18n";
import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { headers } from "next/headers";
import { say } from "@/lib/say";

export default async function EveningNotFound() {
  const lang = toLang((await headers()).get("x-midar-lang"));
  return (
    <Container className="pt-16">
      <EmptyState title={say(lang, "Þessi viðburður fannst ekki", "Event not found")}>
        {say(lang, "Kvöldplan þarf birtan viðburð.", "The evening plan needs a published event.")}
        <div className="mt-6">
          <ButtonLink href="/vidburdir">{say(lang, "Skoða alla viðburði", "See all events")}</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
