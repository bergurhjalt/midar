import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Allt sem hentar börnum og fjölskyldunni: sýningar, sögustundir, bíó með íslensku tali og leikir.", en: "Everything for children and families: shows, story time, films dubbed in Icelandic and matches.", de: "Alles für Kinder und Familien: Vorstellungen, Vorlesen, Filme mit isländischer Synchronisation und Spiele.", fr: "Tout pour les enfants et les familles : spectacles, heures du conte, films doublés en islandais et matchs.", es: "Todo para niños y familias: funciones, cuentacuentos, cine doblado al islandés y partidos.", it: "Tutto per bambini e famiglie: spettacoli, letture, film doppiati in islandese e partite.", pl: "Wszystko dla dzieci i rodzin: spektakle, czytanie, filmy z islandzkim dubbingiem i mecze.", zh: "适合儿童和家庭的内容：演出、故事时间、冰岛语配音电影和比赛。", ja: "子どもと家族向け：公演、読み聞かせ、アイスランド語吹き替えの映画、試合。" };
const category = categoryDef("fjolskyldan")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Viðburðir fyrir börn á Íslandi: dagskrá og staðir", "Events for kids in Iceland: listings and venues"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
