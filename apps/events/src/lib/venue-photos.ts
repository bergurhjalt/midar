import manifest from "../data/venue-photos.json";
import type { Picture } from "./images";

type Photo = (typeof manifest.photos)[number];

const byName = new Map<string, Photo>();
for (const photo of manifest.photos) {
  for (const name of photo.names) byName.set(name.trim().toLocaleLowerCase("is"), photo);
}

function creditOf(photo: Photo): string {
  return `${photo.author}, ${photo.license}, Wikimedia`;
}

/** A committed Wikimedia photo. Served from the repo, so production needs no image ingest. */
export function committedPhoto(name: string | null | undefined): Picture | null {
  if (!name) return null;
  const photo = byName.get(name.trim().toLocaleLowerCase("is"));
  if (!photo) return null;
  const credit = creditOf(photo);
  return {
    variants: [
      ...[320, 480, 640].map((w) => ({ url: `/venue-photos/${photo.id}-${w}.webp`, w, h: Math.round((photo.height * w) / photo.width) })),
      { url: `/venue-photos/${photo.id}-960.webp`, w: photo.width, h: photo.height },
    ],
    width: photo.width,
    height: photo.height,
    dominant: null,
    sourceUrl: photo.sourceUrl,
    origin: "wikimedia",
    license: credit,
    credit,
    creditUrl: photo.sourceUrl,
    fromVenue: true,
  };
}

export function committedPhotoIds(): string[] {
  return manifest.photos.map((photo) => photo.id);
}
