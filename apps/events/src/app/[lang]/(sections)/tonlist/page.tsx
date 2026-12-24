import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Tónleikar af öllum stærðum, frá Hörpu til kjallarabara, klassík, djass, popp og rokk um allt land.", en: "Concerts of every size, from Harpa to basement bars: classical, jazz, pop and rock across Iceland.", de: "Konzerte jeder Größe, von der Harpa bis zu Kellerbars: Klassik, Jazz, Pop und Rock in ganz Island.", fr: "Des concerts de toutes tailles, de Harpa aux bars en sous-sol : classique, jazz, pop et rock dans toute l'Islande.", es: "Conciertos de todos los tamaños, de Harpa a bares de sótano: clásica, jazz, pop y rock en toda Islandia.", it: "Concerti di ogni dimensione, da Harpa ai bar in cantina: classica, jazz, pop e rock in tutta l'Islanda.", pl: "Koncerty każdej wielkości, od Harpy po piwniczne bary: klasyka, jazz, pop i rock w całej Islandii.", zh: "各种规模的音乐会，从哈尔帕音乐厅到地下酒吧：古典、爵士、流行和摇滚，遍布冰岛。", ja: "ハルパから地下のバーまで、規模を問わないコンサート。クラシック、ジャズ、ポップ、ロックがアイスランド各地で。" };
const category = categoryDef("tonlist")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Tónleikar á Íslandi: dagskrá, staðir og miðar", "Concerts in Iceland: listings, venues and tickets"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
