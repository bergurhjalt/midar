import type { ReactNode } from "react";
import type { Lang } from "@/lib/locale";
import type { Picture } from "@/lib/images";
import { pictureCredit } from "@/lib/images";
import { ExternalLink } from "../external-link";
import { Link } from "../lang";
import { cn } from "../ui";
import { GeneratedPoster } from "./generated-poster";
import { ImageCredit } from "./image-credit";
import { StoredImage } from "./stored-image";

/**
 * One card for places and offers: restaurants, stays, halls, evening ideas and gift cards. Rounded,
 * on paper-2, the whole card is one link (the title stretches over it); extra actions sit above it.
 * The picture box is always there, a photo or the designed poster (name and town), so the title sits
 * in the same place either way. Actions are quiet here: the red button belongs to a detail page.
 */
export function PlaceCard({
  href,
  external = false,
  lang,
  title,
  titleNode,
  titleLang,
  credit,
  lines = [],
  picture,
  fit = "cover",
  aspect = "aspect-[16/9]",
  poster,
  sizes = "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
  priority = false,
  heading = "h3",
  actions,
  card = "place",
  className,
}: {
  href: string;
  external?: boolean;
  lang: Lang;
  title: string;
  /** What the heading shows, when it needs markup (PlanTitle marks an English place name). Defaults to `title`. */
  titleNode?: ReactNode;
  /** The credit line on the picture. Defaults to pictureCredit(picture). */
  credit?: string | null;
  /** Set when the title is in the other language (a source name), e.g. "en" on an Icelandic page. */
  titleLang?: string;
  lines?: (string | null | undefined | false)[];
  picture?: Picture | null;
  /** "contain" for logos, on the picture's own colour. */
  fit?: "cover" | "contain";
  aspect?: string;
  poster: { category: string | null; line?: string | null };
  sizes?: string;
  /** The first card on a page is often the largest paint: load its picture first, not lazily. */
  priority?: boolean;
  heading?: "h2" | "h3";
  actions?: ReactNode;
  card?: string;
  className?: string;
}) {
  const Heading = heading;
  const stretched = "after:absolute after:inset-0 after:content-[''] focus-visible:outline-offset-4";
  return (
    <article data-card={card} className={cn("group relative flex h-full flex-col overflow-hidden rounded-md border border-line bg-paper-2 transition-colors duration-150 hover:bg-paper-3", className)}>
      <div className={cn("relative overflow-hidden bg-paper-3", aspect)} style={picture?.dominant ? { background: picture.dominant } : undefined}>
        {picture ? (
          <>
            <StoredImage picture={picture} sizes={sizes} priority={priority} alt="" className={fit === "contain" ? "object-contain p-4" : undefined} />
            <ImageCredit text={credit === undefined ? pictureCredit(picture) : credit} lang={lang} />
          </>
        ) : (
          <GeneratedPoster title={title} line={poster.line} category={poster.category} lang={lang} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <Heading className="display break-words text-lg leading-snug" lang={titleLang}>
          {external ? (
            <ExternalLink href={href} lang={lang} className={stretched}>
              {titleNode ?? title}
            </ExternalLink>
          ) : (
            <Link href={href} className={stretched}>
              {titleNode ?? title}
            </Link>
          )}
        </Heading>
        {lines.filter(Boolean).map((line, i) => (
          <p key={i} className="break-words text-sm text-ink-2">
            {line}
          </p>
        ))}
        {actions ? <div className="relative z-10 mt-auto flex flex-wrap gap-2 pt-3">{actions}</div> : null}
      </div>
    </article>
  );
}
