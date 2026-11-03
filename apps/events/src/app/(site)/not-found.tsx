import { ButtonLink, Container, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <Container className="pt-16">
      <EmptyState title="Síðan fannst ekki">
        Hlekkurinn er úreltur eða rangt skrifaður.
        <div className="mt-6">
          <ButtonLink href="/">Á forsíðu</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
