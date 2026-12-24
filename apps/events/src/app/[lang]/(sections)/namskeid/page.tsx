import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";

export const revalidate = 300;

const INTRO = { is: "Námskeið, fyrirlestrar, vinnustofur og bókaklúbbar. Vikuleg dagskrá bókasafnanna er í „Í gangi“.", en: "Courses, talks, workshops and book clubs. The libraries' weekly programmes are under \"On now\"." };
const category = categoryDef("namskeid")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: lang === "en" ? "Courses and talks in Iceland: listings and venues" : "Námskeið og erindi á Íslandi: dagskrá og staðir", description: INTRO[lang], alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={INTRO[lang]} />;
}
