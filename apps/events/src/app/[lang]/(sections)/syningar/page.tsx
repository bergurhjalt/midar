import type { Metadata } from "next";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Myndlist, söfn og sýningaropnanir. Sýningar sem standa yfir eru hér með opnunartímum sínum, ekki fölskum klukkutímum.", en: "Art, museums and openings. Long-running exhibitions appear with their opening dates, never a fake clock time." };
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
