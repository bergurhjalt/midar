import { ButtonLink, Container, EmptyState } from "@/components/ui";

export default function EventNotFound() {
  return (
    <Container className="pt-16">
      <EmptyState title="Þessi viðburður fannst ekki">
        Hann gæti hafa verið tekinn af dagskrá.
        <div className="mt-6">
          <ButtonLink href="/vidburdir">Skoða alla viðburði</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
