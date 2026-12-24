import type { Lang } from "@/lib/locale";
import { Body, Container, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

/** Shared look for every email: light, one column, system fonts, the miðar wordmark. */
export const colors = { bg: "#f7f5f1", card: "#ffffff", fg: "#15120e", muted: "#6b645b", accent: "#e8452c", border: "#e7e2da" };

export function EmailLayout({ preview, lang, footer, children }: { preview: string; lang: Lang; footer: ReactNode; children: ReactNode }) {
  return (
    <Html lang={lang}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: colors.bg, color: colors.fg, fontFamily: "-apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif", margin: 0, padding: "24px 0" }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
          <Text style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5, margin: "0 0 16px" }}>
            miðar<span style={{ color: colors.accent }}>.</span>
          </Text>
          <Section style={{ backgroundColor: colors.card, borderRadius: 16, padding: 24, border: `1px solid ${colors.border}` }}>{children}</Section>
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: "18px", marginTop: 16 }}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function Button({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ display: "inline-block", backgroundColor: colors.fg, color: "#ffffff", borderRadius: 999, padding: "12px 22px", fontWeight: 700, fontSize: 15, textDecoration: "none" }}>
      {children}
    </Link>
  );
}

export type EmailEvent = { title: string; url: string; when: string; place: string | null; price: string | null; imageUrl: string | null };

export function EventItem({ e }: { e: EmailEvent }) {
  return (
    <Section style={{ marginBottom: 18 }}>
      {e.imageUrl ? <Img src={e.imageUrl} alt="" width="512" style={{ width: "100%", maxWidth: 512, borderRadius: 12, marginBottom: 8 }} /> : null}
      <Text style={{ color: colors.accent, fontSize: 13, fontWeight: 700, margin: 0 }}>{e.when}</Text>
      <Heading as="h3" style={{ fontSize: 18, lineHeight: "24px", margin: "2px 0" }}>
        <Link href={e.url} style={{ color: colors.fg, textDecoration: "none" }}>
          {e.title}
        </Link>
      </Heading>
      <Text style={{ color: colors.muted, fontSize: 14, margin: 0 }}>{[e.place, e.price].filter(Boolean).join(" · ")}</Text>
    </Section>
  );
}

export { Heading, Hr, Link, Text };
