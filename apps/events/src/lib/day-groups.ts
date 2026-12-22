/** Cards per "Sýna fleiri" step. Page N shows the first N × 24, so ?sida=N is a stable, crawlable URL that works without JavaScript. */
export const PAGE_SIZE = 24;

/** The first `limit` cards across the day groups, in order; a group cut short keeps its day total for its own "og N til" link. */
export function sliceDayGroups<G extends { items: unknown[] }>(groups: G[], limit: number): { groups: G[]; shown: number; more: boolean } {
  const out: G[] = [];
  let left = limit;
  let more = false;
  for (const group of groups) {
    if (left <= 0) {
      more = true;
      break;
    }
    const items = group.items.slice(0, left);
    if (items.length < group.items.length) more = true;
    left -= items.length;
    out.push({ ...group, items });
  }
  return { groups: out, shown: limit - left, more };
}
