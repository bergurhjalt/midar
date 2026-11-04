import { CalendarPlus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EventGrid } from "@/components/event-card";
import { ShareButton } from "@/components/share-button";
import { Container, EmptyState, PageTitle } from "@/components/ui";
import { eventTitle, localize, t, toLang } from "@/lib/i18n";
import { formatDay } from "@/lib/time";
import { getPlan } from "@/server/data/plans";

type Props = { params: Promise<{ lang: string; code: string }>; searchParams: Promise<{ nytt?: string }> };

const loadPlan = cache((code: string) => getPlan(code));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code, lang: l } = await params;
  const lang = toLang(l);
  const plan = await loadPlan(code);
  if (!plan) return { title: t(lang).plan.title, robots: { index: false } };
  const titles = plan.events.map((e) => eventTitle(e, lang));
  const title = plan.title ?? `${t(lang).plan.title}: ${titles.slice(0, 2).join(", ")}${titles.length > 2 ? " …" : ""}`;
  return {
    title,
    description: titles.join(" · "),
    // A private plan someone shares in a chat: never in search results.
    robots: { index: false, follow: false },
    openGraph: { title, description: titles.join(" · "), url: localize(`/vid-forum/${code}`, lang) },
  };
}

export default async function PlanPage({ params, searchParams }: Props) {
  const { code, lang: l } = await params;
  const lang = toLang(l);
  const s = t(lang);
  const { nytt } = await searchParams;
  const plan = await loadPlan(code);
  if (!plan) notFound();
  const now = new Date();
  const upcoming = plan.events.filter((e) => e.nextStart >= now);
  const days = [...new Set(upcoming.map((e) => formatDay(e.nextStart, lang)))];
  const title = plan.title ?? s.plan.shareTitle;
  return (
    <Container>
      <PageTitle sub={days.join(" · ") || undefined}>{title}</PageTitle>
      {nytt ? (
        <p role="status" className="mb-6 rounded-2xl bg-accent-soft p-4 font-semibold text-accent-soft-fg">
          {s.plan.made}
        </p>
      ) : null}
      <div className="mb-8 flex flex-wrap gap-3">
        <ShareButton title={title} text={plan.events.map((e) => eventTitle(e, lang)).join(" · ")} />
        {upcoming.length ? (
          <a href={`/dagatal/plan/${plan.id}.ics`} className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-semibold hover:bg-surface-2">
            <CalendarPlus aria-hidden className="size-4" />
            {s.plan.addAll}
          </a>
        ) : null}
      </div>
      {plan.events.length === 0 ? (
        <EmptyState title={s.plan.empty} />
      ) : (
        <>
          <h2 className="sr-only">{s.plan.title}</h2>
          <EventGrid events={plan.events} lang={lang} priorityCount={5} />
        </>
      )}
    </Container>
  );
}
