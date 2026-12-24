import { buildCalendar } from "@/lib/ical";
import { eveningPath, parseEveningQuery } from "@/lib/evening-plan";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { loadEveningPlan } from "@/server/evening-plan";
import { isLang, type Lang } from "@/lib/locale";
import { say } from "@/lib/say";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: file } = await params;
  const slug = decodeURIComponent(file).replace(/\.ics$/i, "");
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const loaded = await loadEveningPlan(slug, Object.fromEntries(url.searchParams));
  if (loaded.plan.kind === "missing") return new Response("Not found", { status: 404 });
  if (loaded.plan.kind !== "plan") return new Response("Not found", { status: 404 });
  const plan = loaded.plan;
  const requested = url.searchParams.get("lang") ?? "is";
  const lang: Lang = isLang(requested) ? requested : "is";
  const events = [];
  if (plan.dinner && plan.dinnerStart && plan.dinnerEnd) {
    events.push({
      uid: `dinner-${plan.dinner.id}-${plan.showing.start.toISOString()}@midar`,
      start: plan.dinnerStart,
      end: plan.dinnerEnd,
      title: `${say(lang, "Kvöldverður", "Dinner")}: ${plan.dinner.name}`,
      location: plan.dinner.name,
      url: plan.dinner.action?.href ?? plan.dinner.href ?? undefined,
    });
  }
  events.push({
    uid: `event-${plan.event.slug}-${plan.showing.start.toISOString()}@midar`,
    start: plan.showing.start,
    end: plan.showing.timeUnconfirmed ? null : plan.eventEnd,
    allDay: plan.showing.timeUnconfirmed,
    title: plan.event.title,
    location: plan.event.venueName ?? undefined,
    url: absoluteUrl(`/vidburdir/${plan.event.slug}`),
  });
  if (plan.after && plan.afterStart && plan.afterEnd) {
    events.push({
      uid: `after-${plan.after.id}-${plan.showing.start.toISOString()}@midar`,
      start: plan.afterStart,
      end: plan.afterEnd,
      title: `${say(lang, "Eftir á", "After")}: ${plan.after.name}`,
      location: plan.after.name,
      url: plan.after.action?.href ?? plan.after.href ?? undefined,
    });
  }
  const body = buildCalendar({
    name: `${say(lang, "Kvöldið þitt", "Your evening")} · ${SITE_NAME}`,
    url: absoluteUrl(eveningPath(slug, parseEveningQuery(Object.fromEntries(url.searchParams)))),
    events,
  });
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${slug}-kvoldid.ics"`,
      "cache-control": "no-store",
    },
  });
}
