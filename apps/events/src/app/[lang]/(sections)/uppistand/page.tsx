import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Grín, spuni og opnir hljóðnemar, á íslensku og ensku.", en: "Comedy, improv and open mics, in Icelandic and English.", de: "Comedy, Impro und Open Mic, auf Isländisch und Englisch.", fr: "Humour, improvisation et micros ouverts, en islandais et en anglais.", es: "Comedia, improvisación y micrófonos abiertos, en islandés e inglés.", it: "Cabaret, improvvisazione e microfoni aperti, in islandese e in inglese.", pl: "Komedia, improwizacja i otwarte mikrofony, po islandzku i angielsku.", zh: "喜剧、即兴和开放麦，有冰岛语和英语场次。", ja: "コメディ、即興、オープンマイク。アイスランド語と英語の回があります。" };
const category = categoryDef("uppistand")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Uppistand á Íslandi: dagskrá, staðir og miðar", "Comedy in Iceland: listings, venues and tickets"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
