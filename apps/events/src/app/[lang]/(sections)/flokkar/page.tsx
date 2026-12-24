import type { Metadata } from "next";
import { CategoryTile } from "@/components/tiles";
import { Container, PageTitle } from "@/components/ui";
import { t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { listCategories } from "@/server/data/places";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Flokkar: tónlist, leikhús, bíó og íþróttir", "Categories: music, theatre, film and sport"),
    description:
      lang === "en"
        ? "Music, comedy, theatre, film, sports, exhibitions, courses, food, nightlife and festivals in Iceland. Each category lists what is on."
        : "Tónlist, uppistand, leikhús, bíó, íþróttir, sýningar, námskeið, matur, næturlíf og hátíðir á Íslandi. Hver flokkur sýnir það sem er á dagskrá.",
    alternates: alternates("/flokkar", lang), openGraph: openGraph({ path: "/flokkar", lang }),
  };
}

export default async function CategoriesPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const categories = await listCategories();
  return (
    <Container>
      <PageTitle sub={say(lang, "Hver flokkur er sín eigin síða með dagskrá eftir dögum.", "Every category is its own page, with its programme by day.")}>{t(lang).nav.categories}</PageTitle>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((c) => (
          <li key={c.id}>
            <CategoryTile category={c} lang={lang} sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
