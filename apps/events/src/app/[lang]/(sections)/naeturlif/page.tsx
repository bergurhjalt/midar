import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";

export const revalidate = 300;

const INTRO = { is: "Klúbbakvöld, plötusnúðar, barir og dansleikir.", en: "Club nights, DJs, bars and dances." };
const category = categoryDef("naeturlif")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: lang === "en" ? "Nightlife in Iceland: tonight's listings and venues" : "Næturlíf á Íslandi: dagskrá kvöldsins og staðir", description: INTRO[lang], alternates: alternates(category.path, lang), openGraph: openGraph({ path: category.path, lang }) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  return <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={INTRO[lang]} />;
}
