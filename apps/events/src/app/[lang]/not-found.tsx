"use client";

import { useLang } from "@/components/lang";
import { ButtonLink, Container, EmptyState } from "@/components/ui";

export default function NotFound() {
  const en = useLang() === "en";
  return (
    <Container className="pt-16">
      <EmptyState title={en ? "Page not found" : "Síðan fannst ekki"}>
        {en ? "The link is out of date or mistyped." : "Hlekkurinn er úreltur eða rangt skrifaður."}
        <div className="mt-6">
          <ButtonLink href="/">{en ? "Home" : "Á forsíðu"}</ButtonLink>
        </div>
      </EmptyState>
    </Container>
  );
}
