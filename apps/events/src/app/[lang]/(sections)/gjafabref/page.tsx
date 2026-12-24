import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { PlaceCard } from "@/components/cards/place-card";
import { ExternalLink } from "@/components/external-link";
import { giftLine } from "@/lib/gifts";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { loadGiftHighlights } from "@/server/gifts";
import { say } from "@/lib/say";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Gjafabréf og gjafahugmyndir á miðar: stutt úrval", "Gift cards and gift ideas on miðar: a short list"),
    description:
      lang === "en"
        ? "A few gift ideas. The full selection is on gefagjof.is."
        : "Nokkrar gjafahugmyndir. Allt úrvalið er á gefagjof.is.",
    alternates: alternates("/gjafabref", lang), openGraph: openGraph({ path: "/gjafabref", lang }),
  };
}

export default async function GiftCardsPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const gifts = await loadGiftHighlights();
  return (
    <Container>
      <PageTitle
        sub={
          en
            ? "miðar shows a few highlights only. Every gift card in Iceland is on gefagjof.is."
            : "miðar sýnir aðeins nokkur dæmi. Öll gjafabréf á Íslandi eru á gefagjof.is."
        }
      >
        {say(lang, "Gjafabréf", "Gift cards")}
      </PageTitle>
      <p className="mt-6">
        <ExternalLink lang={lang} className="inline-flex h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper" href="https://gefagjof.is/gjafir">
          {say(lang, "Sjá öll gjafabréf á gefagjof.is", "See every gift on gefagjof.is")}
        </ExternalLink>
      </p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gifts.map((gift) => (
          <li key={gift.id}>
            <PlaceCard href={gift.url} external lang={lang} title={gift.name} lines={[giftLine(gift, lang), say(lang, "Á gefagjof.is", "On gefagjof.is")]} poster={{ category: "hatidir", line: null }} card="gift" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
