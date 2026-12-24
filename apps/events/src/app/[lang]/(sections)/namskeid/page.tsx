import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Námskeið, fyrirlestrar, vinnustofur og bókaklúbbar. Vikuleg dagskrá bókasafnanna er í „Í gangi“.", en: "Courses, talks, workshops and book clubs. The libraries' weekly programmes are under \"On now\".", de: "Kurse, Vorträge, Workshops und Lesekreise. Die Wochenprogramme der Bibliotheken stehen unter „Läuft gerade“.", fr: "Cours, conférences, ateliers et clubs de lecture. Les programmes hebdomadaires des bibliothèques sont sous « En cours ».", es: "Cursos, charlas, talleres y clubes de lectura. Los programas semanales de las bibliotecas están en «En curso».", it: "Corsi, incontri, laboratori e gruppi di lettura. I programmi settimanali delle biblioteche sono in «In corso».", pl: "Kursy, wykłady, warsztaty i kluby książki. Cotygodniowe programy bibliotek są w „Trwa teraz”.", zh: "课程、讲座、工作坊和读书会。图书馆的每周安排在“进行中”。", ja: "講座、講演、ワークショップ、読書会。図書館の週間予定は「開催中」にあります。" };
const category = categoryDef("namskeid")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Námskeið og erindi á Íslandi: dagskrá og staðir", "Courses and talks in Iceland: listings and venues"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
