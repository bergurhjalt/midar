import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { FollowForm } from "@/components/digest-signup";
import { EventArt } from "@/components/event-art";
import { EventGrid } from "@/components/event-card";
import { ButtonLink, Chip, Container, EmptyState } from "@/components/ui";
import { categoryName, t, toLang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { searchEvents } from "@/server/data/events";
import { getCategoryBySlug } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const c = await getCategoryBySlug(slug);
  if (!c) return { title: lang === "en" ? "Category not found" : "Flokkur fannst ekki" };
  const name = categoryName(c, lang);
  return {
    title: name,
    description: lang === "en" ? `${name} in Iceland.` : (c.description ?? `${c.name} á Íslandi.`),
    alternates: alternates(`/flokkar/${slug}`, lang),
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const s = t(lang);
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const name = categoryName(category, lang);
  const result = await searchEvents({ category: slug, sort: "dags", page: 1, limit: 24 });
  const q = (extra: string) => `/vidburdir?flokkur=${slug}${extra}`;
  const en = lang === "en";

  return (
    <Container>
      <header className="relative mt-4 overflow-hidden rounded-3xl bg-surface-2">
        {category.imageUrl ? (
          <Image {...imageProps(category.imageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        ) : (
          // The h1 below names the category; no label on the art.
          <EventArt category={category.slug} size="hero" label={false} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
        <div className="relative flex min-h-56 flex-col justify-end p-6 text-white sm:min-h-72 sm:p-10">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{name}</h1>
          {category.description && !en ? <p className="mt-2 max-w-xl text-white/85 sm:text-lg">{category.description}</p> : null}
        </div>
      </header>

      <nav aria-label={s.quickLinks} className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href={q("&hvenaer=ikvold")}>{s.tonight}</Chip>
        <Chip href={q("&hvenaer=helgin")}>{s.weekend}</Chip>
        <Chip href={q("&okeypis=1")}>{s.free}</Chip>
        <Chip href={q("&rodun=vinsaelt")}>{en ? "Most popular" : "Vinsælast"}</Chip>
        <Chip href={q("&syn=kort")}>{s.map}</Chip>
      </nav>

      <div className="mt-6 flex flex-wrap items-start gap-4">
        <FollowForm kind="category" targetId={category.id} name={name} />
        <CalendarSubscribe feed={`/dagatal/flokkur/${slug}.ics`} lang={lang} />
      </div>

      <section className="mt-8" aria-label={en ? "On the programme" : "Á dagskrá"}>
        {result.items.length === 0 ? (
          <EmptyState title={en ? "Nothing on in this category" : "Ekkert á dagskrá í þessum flokki"}>
            {en ? "Check back later or browse other categories." : "Kíktu aftur síðar eða skoðaðu aðra flokka."}
          </EmptyState>
        ) : (
          <>
            <h2 className="sr-only">{en ? "Events in this category" : "Viðburðir í flokknum"}</h2>
            <EventGrid events={result.items} lang={lang} priorityCount={4} />
          </>
        )}
      </section>
      {result.hasMore ? (
        <div className="mt-10 flex justify-center">
          <ButtonLink variant="secondary" href={q("")}>
            {en ? `See all: ${name}` : `Sjá alla: ${category.name}`}
          </ButtonLink>
        </div>
      ) : null}
    </Container>
  );
}
