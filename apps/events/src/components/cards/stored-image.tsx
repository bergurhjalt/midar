"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { imageProps, imgAttrs, type Picture } from "@/lib/images";
import { cn } from "../ui";

/**
 * A stored picture. Committed venue photos are local files, so next/image serves them.
 * Other stored variants are already resized, and stay on <img srcset>.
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
  /** Whose picture this is. Venue fallbacks are not the card's own image. */
  mark?: "event" | "film" | "venue" | "restaurant";
}) {
  const [loaded, setLoaded] = useState(false);
  const src0 = picture.variants[0]?.url ?? "";
  const remote = src0.startsWith("https://");
  const committed = src0.startsWith("/venue-photos/") || src0.startsWith("/restaurant-photos/") || remote;
  if (committed) {
    const src = picture.variants.at(-1)!.url;
    const remoteProps = remote ? imageProps(src) : { src };
    return (
      <Image
        src={remoteProps.src}
        unoptimized={"unoptimized" in remoteProps ? remoteProps.unoptimized : undefined}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        className={cn("object-cover", className)}
        style={{ background: picture.dominant ?? "var(--paper-3)", ...style }}
        data-own={mark}
      />
    );
  }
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
      decoding={priority ? "sync" : "async"}
      data-own={mark}
      onLoad={() => setLoaded(true)}
      ref={(el) => {
        if (el?.complete && !loaded) setLoaded(true);
      }}
      data-fade={priority ? undefined : ""}
      className={cn(priority ? "block w-full object-cover" : "h-full w-full object-cover", !priority && "img-fade", !priority && loaded && "is-loaded", className)}
      style={{ background: picture.dominant ?? "var(--paper-3)", aspectRatio: priority ? `${a.width} / ${a.height}` : undefined, ...style }}
    />
  );
}
