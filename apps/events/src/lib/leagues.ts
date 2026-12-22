/** How many leagues the sports page shows before "Fleiri deildir" / "More leagues". */
export const TOP_LEAGUES = 6;

/**
 * The leagues with the most upcoming matches first, the selected one always among them; the rest
 * go behind the "more" button. Ties keep alphabetical order so the list does not jump between builds.
 */
export function splitLeagues<T extends { key: string; name: string; upcoming: number }>(comps: T[], active: string | undefined, n = TOP_LEAGUES): { top: T[]; rest: T[] } {
  const sorted = [...comps].sort((a, b) => b.upcoming - a.upcoming || a.name.localeCompare(b.name, "is"));
  const top = sorted.slice(0, n);
  const picked = active ? sorted.find((c) => c.key === active) : undefined;
  if (picked && !top.includes(picked)) top.splice(n - 1, 1, picked);
  return { top, rest: sorted.filter((c) => !top.includes(c)) };
}
