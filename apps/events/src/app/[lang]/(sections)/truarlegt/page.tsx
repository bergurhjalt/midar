import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Messur, helgistundir og annað kirkjustarf. Tónleikar í kirkjum eru undir Tónlist.", en: "Services and church life. Concerts in churches are under Music." };
const category = categoryDef("truarlegt")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Trúarlegir viðburðir á Íslandi: dagskrá og staðir", "Church events in Iceland: listings and venues here"), description: forLang(lang, INTRO), alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={forLang(lang, INTRO)} />;
}
