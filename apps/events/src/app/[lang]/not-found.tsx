"use client";

import { useLang } from "@/components/lang";
import { ButtonLink, Container } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function NotFound() {
  const s = t(useLang()).notFound;
  return (
    <Container className="pt-16">
      <div className="print mx-auto max-w-md rounded-sm bg-ink p-8 text-paper" style={{ boxShadow: "var(--shadow-pin)" }}>
        <p className="eyebrow opacity-80">404</p>
        <h1 className="plakat mt-2 text-5xl">{s.title}</h1>
        <p className="mt-4 opacity-85">{s.sub}</p>
        <ButtonLink href="/" variant="primary" className="mt-6">
          {s.home}
        </ButtonLink>
      </div>
    </Container>
  );
}
