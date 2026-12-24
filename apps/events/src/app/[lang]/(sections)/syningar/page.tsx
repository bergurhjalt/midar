import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Myndlist, söfn og sýningaropnanir. Sýningar sem standa yfir eru hér með opnunartímum sínum, ekki fölskum klukkutímum.", en: "Art, museums and openings. Long-running exhibitions appear with their opening dates, never a fake clock time.", de: "Kunst, Museen und Eröffnungen. Laufende Ausstellungen stehen hier mit ihren Öffnungstagen, nie mit einer erfundenen Uhrzeit.", fr: "Art, musées et vernissages. Les expositions en cours apparaissent avec leurs dates, jamais avec une heure inventée.", es: "Arte, museos e inauguraciones. Las exposiciones en curso aparecen con sus fechas, nunca con una hora inventada.", it: "Arte, musei e inaugurazioni. Le mostre in corso compaiono con le date di apertura, mai con un orario inventato.", pl: "Sztuka, muzea i wernisaże. Trwające wystawy są tu z datami otwarcia, nigdy ze zmyśloną godziną.", zh: "艺术、博物馆和开幕。正在展出的展览显示开放日期，不会给出虚假的钟点。", ja: "美術、美術館、オープニング。開催中の展覧会は開期で示し、架空の時刻は出しません。" };
const category = categoryDef("syningar")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Sýningar á Íslandi: dagskrá, staðir og tímar", "Exhibitions in Iceland: listings, venues and dates"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
