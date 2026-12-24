/**
 * Source titles and descriptions sometimes use an en dash or an em dash. At render time a spaced
 * dash becomes a spaced hyphen, and an unspaced dash becomes a hyphen. The stored text is unchanged.
 */
export function plainDashes(text: string): string {
  return text.replace(/\s+[\u2013\u2014]\s+/g, " - ").replace(/[\u2013\u2014]/g, "-");
}
