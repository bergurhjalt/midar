import type { CSSProperties } from "react";
import { imgAttrs, type Picture } from "@/lib/images";
import { cn } from "../ui";

/**
 * A stored picture as a plain <img>. Server-rendered, so the home board does not ship a client
 * component per card. The first mosaic image is the only one with fetchpriority=high.
 */
export function StoredImage({
  picture,
  alt = "",
  sizes,
  priority = false,
  targetWidth = 480,
  className,
  style,
  mark,
}: {
  picture: Picture;
  alt?: string;
  sizes: string;
  priority?: boolean;
  targetWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Whose picture this is. A venue photo is not the card's own image. */
  mark?: "event" | "film" | "venue" | "restaurant";
}) {
  const webp = picture.variants.filter((variant) => variant.url.endsWith(".webp"));
  const avif = picture.variants.filter((variant) => variant.url.endsWith(".avif"));
  const a = imgAttrs({ ...picture, variants: webp.length ? webp : picture.variants }, targetWidth);
  const avifSet = avif.map((variant) => `${variant.url} ${variant.w}w`).join(", ");
  return (
    <picture className="absolute inset-0">
      {avifSet ? <source type="image/avif" srcSet={avifSet} sizes={sizes} /> : null}
      <img
        src={a.src}
        srcSet={a.srcSet}
        sizes={sizes}
        width={a.width}
        height={a.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "low"}
        // The LCP picture decodes with the frame it arrives in; async let the first paint go out without it.
        decoding={priority ? "sync" : "async"}
        data-own={mark}
        className={cn("h-full w-full object-cover", className)}
        style={{ background: picture.dominant ?? "var(--paper-3)", ...style }}
      />
    </picture>
  );
}
