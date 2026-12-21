import type { Metadata } from "next";
import { RestaurantList } from "@/components/restaurant-list";
import { VerticalPage } from "@/components/vertical-page";
import { categoryDef, categoryLabel } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";

export const revalidate = 300;

const INTRO = { is: "Veitingastaðir með eigin vef, og matarviðburðir.", en: "Restaurants with their own website, and food events." };
const category = categoryDef("matur-og-drykkur")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: categoryLabel(category, lang), description: INTRO[lang], alternates: alternates(category.path, lang) };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const sp = await searchParams;
  const one = (key: string) => {
    const value = sp[key];
    return Array.isArray(value) ? value[0] : value;
  };
  return (
    <VerticalPage category={category} lang={lang} searchParams={sp} intro={INTRO[lang]}>
      <RestaurantList lang={lang} area={one("svaedi")} cuisine={one("eldhus")} />
    </VerticalPage>
  );
}
