import type { Metadata } from "next";
import { SubmitForm } from "@/components/submit-form";
import { Container, PageTitle } from "@/components/ui";
import { categoryName, t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { listCategories } from "@/server/data/places";
import { say } from "@/lib/say";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Senda inn viðburð á miðar: engin innskráning þarf", "Submit an event to miðar: no account is needed"),
    description: say(lang, "Skipuleggjendur: bættu viðburðinum þínum á miðar. Engin innskráning.", "Organizers: add your event to miðar. No account needed."),
    alternates: alternates("/senda-inn", lang), openGraph: openGraph({ path: "/senda-inn", lang }),
  };
}

export default async function SubmitPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const categories = await listCategories();
  return (
    <Container className="max-w-3xl">
      <PageTitle sub={say(lang, "Engin innskráning. Við förum yfir hverja innsendingu áður en hún birtist, yfirleitt innan sólarhrings.", "No account needed. We review every submission before it goes live, usually within a day.")}>
        {t(lang).nav.submit}
      </PageTitle>
      <SubmitForm categories={categories.map((c) => ({ slug: c.slug, name: categoryName(c, lang) }))} />
    </Container>
  );
}
