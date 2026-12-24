import type { Metadata } from "next";
import { ImageCredit } from "@/components/cards/image-credit";
import { pictureCredit } from "@/lib/images";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { VerticalPage } from "@/components/vertical-page";
import { EmptyState, SectionHeader } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { formatDateRange } from "@/lib/format";
import { listFestivals } from "@/server/data/festivals";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const category = categoryDef("hatidir")!;
const INTRO = { is: "Tónlistarhátíðir, bæjarhátíðir, aðventan og stærri viðburðir. Hátíðir með eigin dagskrá eru efst, með öllu sínu prógrammi eftir dögum og stöðum.", en: "Music festivals, town festivals, Advent and the big occasions. Festivals with their own schedule come first, with the full programme by day and venue." };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Festivals in Iceland: the programme by day and venue" : "Hátíðir á Íslandi: dagskrá eftir dögum og stöðum",
    description: INTRO[lang],
    alternates: alternates("/hatidir", lang),
    openGraph: openGraph({ path: "/hatidir", lang }),
  };
}

export default async function FestivalsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const items = await listFestivals();
  return (
    <VerticalPage category={category} lang={lang} searchParams={await searchParams} intro={INTRO[lang]}>
      <section aria-labelledby="festivals-list" className="mt-10">
        <SectionHeader id="festivals-list" title={en ? "Festivals with a schedule" : "Hátíðir með dagskrá"} ink={category.ink} />
        {items.length === 0 ? (
          <EmptyState title={en ? "No festivals listed right now" : "Engar hátíðir á skrá í augnablikinu"} />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2">
            {items.map((f) => (
              <li key={f.id}>
                <Link href={`/hatidir/${f.slug}`} className="lift group relative block">
                  <div className="poster relative aspect-[16/9] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: f.picture?.dominant ?? undefined }}>
                    {f.picture ? <StoredImage picture={f.picture} sizes="(min-width: 640px) 50vw, 100vw" targetWidth={960} /> : <div aria-hidden className="print absolute inset-0" style={{ background: category.ink }} />}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                    {f.picture ? <ImageCredit text={pictureCredit(f.picture)} lang={lang} className="bottom-auto top-1.5" /> : null}
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <p className="plakat text-3xl leading-none">{f.name}</p>
                      <p className="eyebrow mt-1 text-white/85">
                        {formatDateRange(new Date(`${f.startsOn}T12:00:00Z`), new Date(`${f.endsOn}T12:00:00Z`), lang)} · {t(lang).eventsCount(f.eventCount)}
                      </p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </VerticalPage>
  );
}
