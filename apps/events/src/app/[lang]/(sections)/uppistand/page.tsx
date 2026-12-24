import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";

export const revalidate = 300;

const INTRO = { is: "Grín, spuni og opnir hljóðnemar, á íslensku og ensku.", en: "Comedy, improv and open mics, in Icelandic and English." };
const category = categoryDef("uppistand")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: lang === "en" ? "Comedy in Iceland: listings, venues and tickets" : "Uppistand á Íslandi: dagskrá, staðir og miðar", description: INTRO[lang], alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={INTRO[lang]} />;
}
