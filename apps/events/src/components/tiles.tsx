import Image from "next/image";
import Link from "next/link";
import { imageProps } from "@/lib/images";
import { EventArt } from "./event-art";
import { plural } from "@/lib/format";
import type { CategorySummary, VenueSummary } from "@/server/data/places";

function countLabel(n: number) {
  return n === 0 ? "Ekkert á dagskrá" : `${n} ${plural(n, "viðburður", "viðburðir")}`;
}

function Tile({ href, title, sub, imageUrl, sizes, art }: { href: string; title: string; sub: string; imageUrl: string | null; sizes: string; art: { kind: "event" | "place"; category?: string } }) {
  return (
    <Link href={href} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-surface-2">
      {imageUrl ? (
        <Image {...imageProps(imageUrl)} alt="" fill sizes={sizes} className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
      ) : (
        <EventArt kind={art.kind} category={art.category} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <p className="font-display text-xl font-bold leading-tight">{title}</p>
        <p className="mt-0.5 text-sm text-white/85">{sub}</p>
      </div>
    </Link>
  );
}

export function CategoryTile({ category, sizes = "(min-width: 640px) 220px, 45vw" }: { category: CategorySummary; sizes?: string }) {
  return (
    <Tile
      href={`/flokkar/${category.slug}`}
      title={category.name}
      sub={countLabel(category.upcomingCount)}
      imageUrl={category.imageUrl}
      sizes={sizes}
      art={{ kind: "event", category: category.slug }}
    />
  );
}

export function VenueTile({ venue, sizes = "(min-width: 640px) 220px, 45vw" }: { venue: VenueSummary; sizes?: string }) {
  return (
    <Tile
      href={`/stadir/${venue.slug}`}
      title={venue.name}
      sub={[venue.city, countLabel(venue.upcomingCount)].filter(Boolean).join(" · ")}
      imageUrl={venue.imageUrl}
      sizes={sizes}
      art={{ kind: "place" }}
    />
  );
}
