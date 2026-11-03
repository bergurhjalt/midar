const ICELANDIC: Record<string, string> = { ð: "d", þ: "th", æ: "ae", ö: "o", ø: "o", å: "a", ä: "a", ü: "u" };

/** URL slug: Icelandic letters transliterated, accents stripped, lower-case ASCII and dashes. */
export function slugify(s: string): string {
  const out = s
    .toLowerCase()
    .replace(/[ðþæöøåäü]/g, (c) => ICELANDIC[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return out || "vidburdur";
}

/** Six hex characters, enough to keep two same-titled events apart. */
export function shortId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6);
}
