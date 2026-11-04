import Image from "next/image";
import { categoryName, t, type Lang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import type { CategorySummary, VenueSummary } from "@/server/data/places";
import { EventArt } from "./event-art";
import { Link } from "./lang";

function Tile({ href, title, sub, imageUrl, sizes, art }: { href: string; title: string; sub: string; imageUrl: string | null; sizes: string; art: { kind: "event" | "place"; category?: string } }) {
  return (
    <Link href={href} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-surface-2">
      {imageUrl ? (
        <Image {...imageProps(imageUrl)} alt="" fill sizes={sizes} className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
      ) : (
        // The caption below already names the category or place, so the art carries no label.
        <EventArt kind={art.kind} category={art.category} label={false} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <p className="font-display text-xl font-bold leading-tight">{title}</p>
        <p className="mt-0.5 text-sm text-white/85">{sub}</p>
      </div>
    </Link>
  );
}

export function CategoryTile({ category, lang, sizes = "(min-width: 640px) 220px, 45vw" }: { category: CategorySummary; lang: Lang; sizes?: string }) {
  return (
    <Tile
      href={`/flokkar/${category.slug}`}
      title={categoryName(category, lang)}
      sub={t(lang).eventsCount(category.upcomingCount)}
      imageUrl={category.imageUrl}
      sizes={sizes}
      art={{ kind: "event", category: category.slug }}
    />
  );
}

export function VenueTile({ venue, lang, sizes = "(min-width: 640px) 220px, 45vw" }: { venue: VenueSummary; lang: Lang; sizes?: string }) {
  return (
    <Tile
      href={`/stadir/${venue.slug}`}
      title={venue.name}
      sub={[venue.city, t(lang).eventsCount(venue.upcomingCount)].filter(Boolean).join(" · ")}
      imageUrl={venue.imageUrl}
      sizes={sizes}
      art={{ kind: "place" }}
    />
  );
}
