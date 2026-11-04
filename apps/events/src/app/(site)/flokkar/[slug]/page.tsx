import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { EventArt } from "@/components/event-art";
import { EventGrid } from "@/components/event-card";
import { ButtonLink, Chip, Container, EmptyState } from "@/components/ui";
import { imageProps } from "@/lib/images";
import { searchEvents } from "@/server/data/events";
import { getCategoryBySlug } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCategoryBySlug(slug);
  if (!c) return { title: "Flokkur fannst ekki" };
  return { title: c.name, description: c.description ?? `${c.name} á Íslandi.`, alternates: { canonical: `/flokkar/${slug}` } };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const result = await searchEvents({ category: slug, sort: "dags", page: 1, limit: 24 });
  const q = (extra: string) => `/vidburdir?flokkur=${slug}${extra}`;

  return (
    <Container>
      <header className="relative mt-4 overflow-hidden rounded-3xl bg-surface-2">
        {category.imageUrl ? (
          <Image {...imageProps(category.imageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        ) : (
          <EventArt category={category.slug} size="hero" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
        <div className="relative flex min-h-56 flex-col justify-end p-6 text-white sm:min-h-72 sm:p-10">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{category.name}</h1>
          {category.description ? <p className="mt-2 max-w-xl text-white/85 sm:text-lg">{category.description}</p> : null}
        </div>
      </header>

      <nav aria-label="Flýtileiðir" className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href={q("&hvenaer=ikvold")}>Í kvöld</Chip>
        <Chip href={q("&hvenaer=helgin")}>Um helgina</Chip>
        <Chip href={q("&okeypis=1")}>Ókeypis</Chip>
        <Chip href={q("&rodun=vinsaelt")}>Vinsælast</Chip>
        <Chip href={q("&syn=kort")}>Á korti</Chip>
      </nav>

      <section className="mt-8" aria-label="Á dagskrá">
        {result.items.length === 0 ? (
          <EmptyState title="Ekkert á dagskrá í þessum flokki">Kíktu aftur síðar eða skoðaðu aðra flokka.</EmptyState>
        ) : (
          <>
            <h2 className="sr-only">Viðburðir í flokknum</h2>
            <EventGrid events={result.items} priorityCount={4} />
          </>
        )}
      </section>
      {result.hasMore ? (
        <div className="mt-10 flex justify-center">
          <ButtonLink variant="secondary" href={q("")}>
            Sjá alla: {category.name}
          </ButtonLink>
        </div>
      ) : null}
    </Container>
  );
}
