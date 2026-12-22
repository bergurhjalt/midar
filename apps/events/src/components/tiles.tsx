import { categoryDef, inkFor } from "@/lib/categories";
import { categoryName, t, type Lang } from "@/lib/i18n";
import type { Picture } from "@/lib/images";
import type { CategorySummary, VenueSummary } from "@/server/data/places";
import { PatternFallback } from "./cards/pattern-fallback";
import { StoredImage } from "./cards/stored-image";
import { Link } from "./lang";
import { cn } from "./ui";

function Tile({ href, title, sub, picture, sizes, category, kind }: { href: string; title: string; sub: string; picture: Picture | null; sizes: string; category?: string | null; kind: "category" | "venue" }) {
  const def = categoryDef(category);
  return (
    <Link href={href} className="lift group relative block">
      <div className="poster relative aspect-[3/4] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: picture?.dominant ?? undefined }}>
        {picture ? (
          <StoredImage picture={picture} sizes={sizes} targetWidth={480} />
        ) : kind === "category" ? (
          <div aria-hidden className={cn("print absolute inset-0 flex flex-col justify-between p-4", def?.onInk === "dark" ? "text-ink" : "text-white")} style={{ background: inkFor(category) }}>
            {def ? <def.icon className="size-10 opacity-90" strokeWidth={1.5} /> : null}
            <p className="plakat text-2xl leading-tight break-words">{title}</p>
          </div>
        ) : (
          <PatternFallback category={category} />
        )}
        {picture ? <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" /> : null}
        {picture ? (
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <p className="display text-lg leading-tight break-words">{title}</p>
            <p className="mt-0.5 text-sm text-white/85">{sub}</p>
          </div>
        ) : null}
      </div>
      {!picture ? (
        <div className="mt-2 px-0.5">
          <p className="display text-base leading-tight">{title}</p>
          <p className="text-sm text-ink-2">{sub}</p>
        </div>
      ) : null}
    </Link>
  );
}

export function CategoryTile({ category, lang, sizes = "(min-width: 640px) 220px, 45vw" }: { category: CategorySummary; lang: Lang; sizes?: string }) {
  const def = categoryDef(category.slug);
  return (
    <Tile
      href={def?.path ?? `/flokkar/${category.slug}`}
      title={categoryName(category, lang)}
      sub={t(lang).eventsCount(category.upcomingCount)}
      picture={null}
      sizes={sizes}
      category={category.slug}
      kind="category"
    />
  );
}

export function VenueTile({ venue, lang, sizes = "(min-width: 640px) 220px, 45vw" }: { venue: VenueSummary; lang: Lang; sizes?: string }) {
  return (
    <Tile
      href={`/stadir/${venue.slug}`}
      title={venue.name}
      sub={[venue.city, t(lang).eventsCount(venue.upcomingCount)].filter(Boolean).join(" · ")}
      picture={venue.picture}
      sizes={sizes}
      kind="venue"
    />
  );
}
