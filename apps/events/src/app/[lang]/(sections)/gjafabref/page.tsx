import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { giftLine } from "@/lib/gifts";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { loadGiftHighlights } from "@/server/gifts";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Gift cards" : "Gjafabréf",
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
        {en ? "Gift cards" : "Gjafabréf"}
      </PageTitle>
      <p className="mt-6">
        <a className="inline-flex h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper" href="https://gefagjof.is/gjafir" rel="noopener noreferrer">
          {en ? "See every gift on gefagjof.is" : "Sjá öll gjafabréf á gefagjof.is"}
        </a>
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
