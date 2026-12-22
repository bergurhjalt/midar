import { workKey } from "./group-listings";

/**
 * Screening formats cinemas append to a film title: "Avengers: Doomsday - Infinity Vision",
 * "Dune (IMAX)", "Avatar 3D". The format is shown as a badge; the base title finds the film's poster.
 */
const FORMATS: { label: string; re: RegExp }[] = [
  { label: "Infinity Vision", re: /infinity\s*vision/i },
  { label: "IMAX", re: /imax/i },
  { label: "4DX", re: /4\s*dx/i },
  { label: "ScreenX", re: /screen\s*x/i },
  { label: "Dolby Atmos", re: /dolby\s*atmos/i },
  { label: "Dolby Cinema", re: /dolby\s*cinema/i },
  { label: "VIP", re: /vip|l[uú]xus/i },
  { label: "3D", re: /3\s*d/i },
  { label: "2D", re: /2\s*d/i },
];

const SOURCE = FORMATS.map((f) => f.re.source).join("|");
// Only at the end of the title: after " - ", " – ", ":" or in brackets, or as a trailing word.
const TAIL = new RegExp(`(?:\\s+[-–:]\\s*|\\s*\\(\\s*|\\s+)(${SOURCE})\\s*\\)?\\s*$`, "i");

export function formatVariant(title: string): { base: string; format: string | null } {
  const m = TAIL.exec(title);
  if (!m || m.index === 0) return { base: title, format: null };
  const label = FORMATS.find((f) => f.re.test(m[1]!))!.label;
  return { base: title.slice(0, m.index).trim(), format: label };
}

/**
 * A format variant is its own card, but with no picture of its own it shows the poster of the
 * same film (matched by work key without the format), never a generated fallback.
 */
export function borrowVariantPosters<T extends { title: string; poster: unknown }>(films: T[]): (T & { format: string | null })[] {
  const posters = new Map<string, T["poster"]>();
  for (const film of films) {
    if (!film.poster) continue;
    const key = workKey(formatVariant(film.title).base);
    if (!posters.has(key) || !formatVariant(film.title).format) posters.set(key, film.poster);
  }
  return films.map((film) => {
    const { base, format } = formatVariant(film.title);
    const withFormat = { ...film, format };
    if (film.poster || !format) return withFormat;
    const poster = posters.get(workKey(base));
    return poster ? { ...withFormat, poster } : withFormat;
  });
}
