import type { Metadata } from "next";
import { CategoryTile } from "@/components/tiles";
import { Container, PageTitle } from "@/components/ui";
import { listCategories } from "@/server/data/places";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Flokkar",
  description: "Tónlist, uppistand, leikhús, íþróttir, sýningar, námskeið, matur, næturlíf og hátíðir.",
  alternates: { canonical: "/flokkar" },
};

export default async function CategoriesPage() {
  const categories = await listCategories();
  return (
    <Container>
      <PageTitle sub="Veldu flokk til að sjá allt sem er á dagskrá.">Flokkar</PageTitle>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c) => (
          <li key={c.id}>
            <CategoryTile category={c} sizes="(min-width: 1024px) 220px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
