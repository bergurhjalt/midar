import type { Metadata } from "next";
import Image from "next/image";
import { EventArt } from "@/components/event-art";
import { Link } from "@/components/lang";
import { Container, EmptyState, PageTitle } from "@/components/ui";
import { t, toLang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { formatDate } from "@/lib/time";
import { listFestivals } from "@/server/data/festivals";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: t(lang).nav.festivals,
    description: lang === "en" ? "Festivals in Iceland with their full schedule by day and venue." : "Hátíðir á Íslandi með allri dagskrá eftir dögum og stöðum.",
    alternates: alternates("/hatidir", lang),
  };
}

export default async function FestivalsPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const items = await listFestivals();
  return (
    <Container>
      <PageTitle sub={en ? "The full programme, including off-venue, by day and venue." : "Öll dagskráin, líka off-venue, eftir dögum og stöðum."}>{t(lang).nav.festivals}</PageTitle>
      {items.length === 0 ? (
        <EmptyState title={en ? "No festivals listed right now" : "Engar hátíðir á skrá í augnablikinu"} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2">
          {items.map((f) => (
            <li key={f.id}>
              <Link href={`/hatidir/${f.slug}`} className="group relative block aspect-[16/9] overflow-hidden rounded-3xl bg-surface-2">
                {f.heroImageUrl ? (
                  <Image {...imageProps(f.heroImageUrl)} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                ) : (
                  <EventArt category="hatidir" label={false} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="font-display text-2xl font-extrabold leading-tight">{f.name}</p>
                  <p className="text-sm text-white/85">
                    {formatDate(new Date(`${f.startsOn}T12:00:00Z`), lang)} – {formatDate(new Date(`${f.endsOn}T12:00:00Z`), lang)} · {t(lang).eventsCount(f.eventCount)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
