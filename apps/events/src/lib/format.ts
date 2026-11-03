const isk = new Intl.NumberFormat("is-IS", { maximumFractionDigits: 0 });

export function formatKr(n: number): string {
  return `${isk.format(n)} kr.`;
}

/** "Ókeypis", "4.900 kr.", "Frá 4.900 kr." or null when unknown. */
export function formatPrice(min: number | null | undefined, max: number | null | undefined, isFree = false): string | null {
  if (isFree || (min === 0 && (max ?? 0) === 0)) return "Ókeypis";
  if (min == null && max == null) return null;
  const lo = min ?? max!;
  const hi = max ?? min!;
  return lo === hi ? formatKr(lo) : `Frá ${formatKr(lo)}`;
}

/** Icelandic plural for counts: 1 sýning, 2 sýningar, 21 sýning. */
export function plural(n: number, one: string, many: string): string {
  return n % 10 === 1 && n % 100 !== 11 ? one : many;
}
