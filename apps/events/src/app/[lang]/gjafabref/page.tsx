import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Gift cards" : "Gjafabréf",
    description: lang === "en" ? "No gift card page was found in the permitted sources." : "Engin gjafabréfasíða fannst í leyfilegum heimildum.",
    alternates: alternates("/gjafabref", lang),
  };
}

export default async function GiftCardsPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  return (
    <Container>
      <PageTitle>{en ? "Gift cards" : "Gjafabréf"}</PageTitle>
      <p className="mt-4 max-w-2xl text-ink-2">
        {en
          ? "No gift card page was found in OpenStreetMap or in the staging search. Nothing is listed until a vendor's own gift card page is found in a permitted source."
          : "Engin gjafabréfasíða fannst í OpenStreetMap eða í staging-leitinni. Ekkert er birt fyrr en gjafabréfasíða á eigin vef staðar finnst í leyfilegri heimild."}
      </p>
    </Container>
  );
}
