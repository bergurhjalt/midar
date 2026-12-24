import type { Metadata } from "next";
import { StoredImage } from "@/components/cards/stored-image";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { pictureCredit } from "@/lib/images";
import { Link } from "@/components/lang";
import { SaveButton } from "@/components/saved";
import { Chip, Container, EmptyState, InkRule } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { eventTitle, formatCount, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { formatDay, formatShortDate, formatTime } from "@/lib/time";
import { listProductions, listTheatres, type Production } from "@/server/data/theatre";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const theatre = categoryDef("leikhus")!;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Leikhús: sýningar á fjölunum með öllum dagsetningum", "Theatre: productions on stage and every date"),
    description: lang === "en"
      ? "Every production on stage, with all its dates. Theatres, times and ticket links as each theatre publishes them. Filter by theatre."
      : "Allar sýningar á fjölunum, með öllum dagsetningum. Leikhús, tímar og miðasala eins og hvert leikhús birtir þau. Síaðu eftir leikhúsi.",
    alternates: alternates("/leikhus", lang),
    openGraph: openGraph({ path: "/leikhus", lang }),
  };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A production: landscape poster, title, theatre, and its dates as a run with the next few as chips. */
function ProductionCard({ p, lang, priority, now }: { p: Production; lang: Lang; priority: boolean; now: Date }) {
  const s = t(lang);
  const title = eventTitle(p, lang);
  const next = p.dates.slice(0, 5);
  const last = p.dates.at(-1);
  const price = formatPrice(p.priceMin, null, p.isFree, lang);
  return (
    <article className="lift group relative flex flex-col sm:flex-row sm:gap-5">
      <div className="poster relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-sm border border-line bg-paper-2 sm:aspect-[3/4] sm:w-44" style={{ background: p.picture?.dominant ?? undefined }}>
        {p.picture ? (
          <>
            <StoredImage picture={p.picture} sizes="(min-width: 640px) 176px, 100vw" priority={priority} />
            <ImageCredit text={pictureCredit(p.picture)} lang={lang} />
          </>
        ) : (
          <GeneratedPoster title={title} category="leikhus" lang={lang} variant="stamp" date={p.dates[0] ?? null} />
        )}
        <div className="absolute right-2 top-2 z-10">
          <SaveButton eventId={p.id} title={title} variant="overlay" />
        </div>
      </div>
      <div className="mt-3 flex min-w-0 flex-1 flex-col sm:mt-0">
        <p className="eyebrow text-ink-2">
          {p.venueName}
          {p.city && p.city !== p.venueName ? ` · ${p.city}` : ""}
        </p>
        <h3 className="display mt-0.5 hyphens-auto break-words text-xl leading-tight sm:text-2xl">
          <Link href={`/vidburdir/${p.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-ink-2">
          {s.theatre.dates(p.dates.length)}
          {last && p.dates.length > 1 ? ` · ${s.theatre.lastDate.toLowerCase()} ${formatShortDate(last, lang)}` : ""}
          {price ? <span className="text-ink"> · {price}</span> : null}
          {p.soldOutDates ? <span className="text-ink"> · {p.soldOutDates} {say(lang, "uppselt", "sold out")}</span> : null}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={s.datesTitle}>
          {next.map((d) => (
            <li key={d.toISOString()} className="rounded-xs border border-line-strong px-2 py-1 text-xs font-semibold">
              {formatDay(d, lang)}
              {p.untimed.includes(d.getTime()) ? ` · ${say(lang, "Tími ÓSTAÐFEST", "Time TBC")}` : ` ${formatTime(d, lang)}`}
            </li>
          ))}
          {p.dates.length > next.length ? <li className="rounded-xs bg-paper-3 px-2 py-1 text-xs font-semibold">+{p.dates.length - next.length}</li> : null}
        </ul>
      </div>
      <span className="sr-only">{now.getFullYear()}</span>
    </article>
  );
}

export default async function TheatrePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang).theatre;
  const now = new Date();
  const venue = first((await searchParams).leikhus);
  const [productions, theatres] = await Promise.all([listProductions({ venue, now }), listTheatres(now)]);
  const href = (v?: string) => (v ? `/leikhus?leikhus=${encodeURIComponent(v)}` : "/leikhus");
  const total = productions.reduce((n, p) => n + p.dates.length, 0);

  return (
    <>
      <section className="border-b border-line" aria-labelledby="theatre-title">
        <Container className="pt-8 sm:pt-12">
          <p className="eyebrow text-ink-2">
            {formatCount(productions.length, lang)} {say(lang, "sýningar á fjölunum", "productions")} · {formatCount(total, lang)} {say(lang, "dagsetningar", "performances")}
          </p>
          <h1 id="theatre-title" className="plakat mt-1 text-hero" style={{ color: theatre.ink }}>
            {s.title}
          </h1>
          <p className="mt-3 max-w-2xl text-ink-2">{s.sub}</p>
          <InkRule ink={theatre.ink} className="mt-5" />
          <nav aria-label={s.theatre} className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-5 sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip href={href()} active={!venue} ink={theatre.ink}>
              {s.allTheatres}
            </Chip>
            {theatres.map((th) => (
              <Chip key={th.slug} href={href(th.slug)} active={venue === th.slug} ink={theatre.ink}>
                {th.name}
                <span className="text-xs opacity-70">{th.productions}</span>
              </Chip>
            ))}
          </nav>
        </Container>
      </section>
      <Container>
        {productions.length === 0 ? (
          <div className="mt-8">
            <EmptyState title={s.none} />
          </div>
        ) : (
          <ul className="mt-8 grid gap-8 lg:grid-cols-2">
            {productions.map((p, i) => (
              <li key={p.id}>
                <ProductionCard p={p} lang={lang} priority={i < 2} now={now} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
