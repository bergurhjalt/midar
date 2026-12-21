import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Container, PageTitle } from "@/components/ui";
import { giftLine, giftSnapshot } from "@/lib/gifts";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Gift cards" : "Gjafabréf",
    description:
      lang === "en"
        ? "Gift certificates listed on gefagjof.is. Each card links to the gift page."
        : "Gjafabréf sem birt eru á gefagjof.is. Hvert kort vísar á gjafasíðuna.",
    alternates: alternates("/gjafabref", lang),
  };
}

export default async function GiftCardsPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const gifts = giftSnapshot.items;
  return (
    <Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: gifts.slice(0, 50).map((gift, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: gift.url,
            name: gift.name,
          })),
        }}
      />
      <PageTitle
        sub={
          en
            ? "Gift certificates published on gefagjof.is. The price is the one that page states. Buy on gefagjof.is."
            : "Gjafabréf sem birt eru á gefagjof.is. Verðið er það sem sú síða nefnir. Kaup fara fram á gefagjof.is."
        }
      >
        {en ? "Gift cards" : "Gjafabréf"}
      </PageTitle>
      <p className="mt-3 text-sm text-ink-2">
        {en ? "Source" : "Heimild"}:{" "}
        <a className="underline" href="https://gefagjof.is/gjafir" rel="noopener noreferrer">
          gefagjof.is
        </a>
        . {giftSnapshot.extracted}.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {gifts.map((gift) => (
          <li key={gift.id} className="border border-line p-4">
            <p className="font-semibold">{gift.name}</p>
            <p className="mt-1 text-sm text-ink-2">{giftLine(gift, lang)}</p>
            <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={gift.url} rel="noopener noreferrer">
              {en ? "View on gefagjof.is" : "Sjá á gefagjof.is"}
            </a>
          </li>
        ))}
      </ul>
    </Container>
  );
}
