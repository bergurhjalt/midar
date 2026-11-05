import { apiEventQuery, apiToFilters } from "@/lib/filters";
import { ok, parseQuery, PUBLIC_CACHE } from "@/server/api";
import { searchEvents } from "@/server/data/events";

export async function GET(request: Request) {
  const q = parseQuery(apiEventQuery, request.url);
  if (!q.ok) return q.response;
  const r = await searchEvents(apiToFilters(q.value));
  return ok(r.items, { meta: { page: r.page, limit: q.value.limit, hasMore: r.hasMore, total: r.total }, cache: PUBLIC_CACHE });
}
