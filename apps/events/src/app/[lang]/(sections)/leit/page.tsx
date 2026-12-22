import type { Metadata } from "next";
import { CategoryTile } from "@/components/tiles";
import { SearchForm } from "@/components/site-chrome";
import { ChipRow } from "@/components/chip-row";
import { Chip, Container, PageTitle } from "@/components/ui";
import { t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { listCategories } from "@/server/data/places";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: t(lang).nav.search, description: lang === "en" ? "Search events, venues and artists in Iceland." : "Leitaðu að viðburðum, stöðum og listamönnum á Íslandi.", alternates: alternates("/leit", lang), openGraph: openGraph({ path: "/leit", lang }), robots: { index: false, follow: true } };
}

/** The search page behind the mobile tab: a big field, shortcuts and the categories. */
export default async function SearchPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const categories = await listCategories();
  const quick = [
    { href: "/vidburdir?hvenaer=ikvold", label: s.tonight },
    { href: "/vidburdir?hvenaer=amorgun", label: s.tomorrow },
    { href: "/vidburdir?hvenaer=helgin", label: s.weekend },
    { href: "/fyrir-born", label: s.forKids },
    { href: "/vidburdir?igangi=1&tegund=exhibition,programme", label: s.rails.ongoing },
  ];
  return (
    <Container>
      <PageTitle>{s.nav.search}</PageTitle>
      <SearchForm lang={lang} autoFocus className="max-w-xl" />
      <ChipRow label={s.quickLinks}>
        {quick.map((q) => (
          <Chip key={q.href} href={q.href}>
            {q.label}
          </Chip>
        ))}
      </ChipRow>
      <h2 className="plakat mt-10 border-b-2 border-ink pb-2 text-2xl">{s.nav.categories}</h2>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((c) => (
          <li key={c.id}>
            <CategoryTile category={c} lang={lang} sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
