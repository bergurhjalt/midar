"use client";

import { useState, type CSSProperties } from "react";
import { imgAttrs, type Picture } from "@/lib/images";
import { cn } from "../ui";

/**
 * A stored picture: <img srcset> from the resized variants, the dominant colour painted behind it
 * and a fade-in once loaded (DESIGN.md §2 and §7). The box keeps its aspect ratio from the parent.
 */
export function StoredImage({
  picture,
  alt = "",
  sizes,
  priority = false,
  targetWidth = 480,
  className,
  style,
}: {
  picture: Picture;
  alt?: string;
  sizes: string;
  priority?: boolean;
  targetWidth?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const [loaded, setLoaded] = useState(false);
  const a = imgAttrs(picture, targetWidth);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- variants are already resized and stored; next/image would add a hop
    <img
      src={a.src}
      srcSet={a.srcSet}
      sizes={sizes}
      width={a.width}
      height={a.height}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onLoad={() => setLoaded(true)}
      ref={(el) => {
        if (el?.complete && !loaded) setLoaded(true);
      }}
      data-fade=""
      className={cn("img-fade h-full w-full object-cover", loaded && "is-loaded", className)}
      style={{ background: picture.dominant ?? "var(--paper-3)", ...style }}
    />
  );
}
