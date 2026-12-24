import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Klúbbakvöld, plötusnúðar, barir og dansleikir.", en: "Club nights, DJs, bars and dances.", de: "Clubnächte, DJs, Bars und Tanz.", fr: "Soirées club, DJ, bars et bals.", es: "Noches de club, DJ, bares y bailes.", it: "Serate in club, DJ, bar e balli.", pl: "Noce klubowe, DJ-e, bary i potańcówki.", zh: "俱乐部之夜、DJ、酒吧和舞会。", ja: "クラブナイト、DJ、バー、ダンス。" };
const category = categoryDef("naeturlif")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Næturlíf á Íslandi: dagskrá kvöldsins og staðir", "Nightlife in Iceland: tonight's listings and venues"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
