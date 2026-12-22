import { categoryDef, inkFor, onInkFor } from "@/lib/categories";
import { categoryName, t, type Lang } from "@/lib/i18n";
import { pictureCredit } from "@/lib/images";
import type { CategorySummary, VenueSummary } from "@/server/data/places";
import { GeneratedPoster } from "./cards/generated-poster";
import { ImageCredit } from "./cards/image-credit";
import { StoredImage } from "./cards/stored-image";
import { Link } from "./lang";

/**
 * A category tile: the name and the event count on the category ink, 4:3, nothing repeated under it.
 * The name is sized to the tile (container query units), so the longest name ("FJÖLSKYLDAN",
 * "EXHIBITIONS") stays on one line at 390 px; hyphenation is the fallback, never a mid-letter break.
 */
export function CategoryTile({ category, lang }: { category: CategorySummary; lang: Lang; sizes?: string }) {
  const def = categoryDef(category.slug);
  const name = categoryName(category, lang);
  return (
    <Link href={def?.path ?? `/flokkar/${category.slug}`} className="lift group relative block">
      <div className="poster print @container relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-sm border border-line p-3 sm:p-4" style={{ background: inkFor(category.slug), color: onInkFor(category.slug) }}>
        {def ? <def.icon aria-hidden className="size-8 opacity-90" strokeWidth={1.5} /> : null}
        <span>
          <span className="plakat block text-[clamp(0.95rem,9.5cqi,1.5rem)] leading-tight hyphens-auto [overflow-wrap:normal]" lang={lang}>
            {name}
          </span>
          <span className="mt-1 block text-sm font-semibold opacity-90">{t(lang).eventsCount(category.upcomingCount)}</span>
        </span>
      </div>
    </Link>
  );
}

/** A venue tile: its photo (credited) at 4:3, or the designed poster with name and town. The name always sits under the picture. */
export function VenueTile({ venue, lang, sizes = "(min-width: 640px) 220px, 45vw", heading = "h2" }: { venue: VenueSummary; lang: Lang; sizes?: string; heading?: "h2" | "h3" }) {
  const Heading = heading;
  const sub = [venue.city, t(lang).eventsCount(venue.upcomingCount)].filter(Boolean).join(" · ");
  return (
    <article className="lift group relative">
      <div className="poster relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: venue.picture?.dominant ?? undefined }}>
        {venue.picture ? (
          <>
            <StoredImage picture={venue.picture} sizes={sizes} targetWidth={480} />
            <ImageCredit text={pictureCredit(venue.picture)} lang={lang} />
          </>
        ) : (
          <GeneratedPoster title={venue.name} line={venue.city} category={null} lang={lang} size="tile" />
        )}
      </div>
      <div className="mt-2 px-0.5">
        <Heading className="display break-words text-base leading-tight hyphens-auto">
          <Link href={`/stadir/${venue.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {venue.name}
          </Link>
        </Heading>
        <p className="text-sm text-ink-2">{sub}</p>
      </div>
    </article>
  );
}
