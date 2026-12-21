import type { Metadata } from "next";
import { Link } from "@/components/lang";
import { ButtonLink, Container, PageTitle } from "@/components/ui";
import { conciergeCopy, planFromMessage, type ConciergePick } from "@/lib/concierge";
import { eventTitle, localize, toLang, type Lang } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";
import { alternates } from "@/lib/seo";
import { formatWhen } from "@/lib/time";
import { getEventBySlug, searchEvents } from "@/server/data/events";
import { writeConciergeIntro } from "@/server/concierge-llm";
import { arvoStatus, searchArvo } from "@/server/partners/arvo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const copy = conciergeCopy(lang);
  return { title: copy.title, description: copy.intro, alternates: alternates("/spjall", lang) };
}

function arvoDevEnabled() {
  return process.env.ARVO_CONCIERGE === "1" && process.env.VERCEL_ENV !== "production" && arvoStatus().configured;
}

async function picksFor(message: string, lang: Lang): Promise<ConciergePick[]> {
  const plan = planFromMessage(message);
  if (plan.dinner) return [];
  const result = await searchEvents(plan.filters);
  const picks: ConciergePick[] = [];
  for (const item of result.items.slice(0, 4)) {
    const detail = await getEventBySlug(item.slug);
    const occurrence = detail?.occurrences[0];
    const ticket = occurrence?.ticketUrl ?? detail?.event.url ?? null;
    picks.push({
      title: eventTitle(item, lang),
      when: formatWhen(item.nextStart, new Date(), lang),
      place: [item.venueName, item.venueCity].filter(Boolean).join(", ") || null,
      price: item.priceMin != null && item.priceMin > 0 ? formatPrice(item.priceMin, item.priceMax, false, lang) : null,
      href: ticket ?? localize(`/vidburdir/${item.slug}`, lang),
      external: Boolean(ticket),
    });
  }
  return picks;
}

export default async function ConciergePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const copy = conciergeCopy(lang);
  const q = ((await searchParams).q ?? "").trim();
  const plan = q ? planFromMessage(q) : null;
  const picks = q && plan && !plan.dinner ? await picksFor(q, lang) : [];
  const intro = q && picks.length ? await writeConciergeIntro(q, picks, lang) : null;
  const arvo = q && plan?.dinner && arvoDevEnabled() ? await searchArvo({ query: "veitingastaður", limit: 5 }).catch(() => []) : [];

  return (
    <Container className="max-w-2xl">
      <PageTitle>{copy.title}</PageTitle>
      <p className="mt-3 text-ink-2">{copy.intro}</p>
      <form className="mt-6" action={localize("/spjall", lang)} method="get">
        <label className="block text-sm font-semibold" htmlFor="q">
          {copy.label}
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input id="q" name="q" defaultValue={q} placeholder={copy.placeholder} className="h-12 min-w-0 flex-1 rounded-sm border border-line bg-paper px-3" />
          <button type="submit" className="h-12 rounded-sm bg-ink px-5 font-semibold text-paper">
            {copy.submit}
          </button>
        </div>
      </form>

      {plan?.dinner ? (
        <section className="mt-8">
          <p>{copy.dinner}</p>
          {arvo.length ? (
            <ul className="mt-4 space-y-3">
              <li className="text-sm text-ink-2">{copy.staging}</li>
              {arvo.map((vendor) => (
                <li key={vendor.key} className="border border-line p-4">
                  <p className="font-semibold">{vendor.name}</p>
                  {vendor.town ? <p className="text-sm text-ink-2">{vendor.town}</p> : null}
                  {vendor.priceFrom ? <p className="text-sm">{vendor.priceFrom} kr.</p> : null}
                  {vendor.profileUrl ? (
                    <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={vendor.profileUrl} rel="noopener noreferrer">
                      {copy.open}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {q && plan && !plan.dinner ? (
        <section className="mt-8" aria-live="polite">
          {intro ? <p className="mb-4">{intro}</p> : null}
          {picks.length === 0 ? <p>{copy.empty}</p> : null}
          <ul className="space-y-3">
            {picks.map((pick) => (
              <li key={pick.href + pick.title} className="border border-line p-4">
                <p className="font-semibold">{pick.title}</p>
                <p className="text-sm text-ink-2">
                  {pick.when}
                  {pick.place ? ` · ${pick.place}` : ""}
                  {pick.price ? ` · ${pick.price}` : ""}
                </p>
                {pick.external ? (
                  <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={pick.href} rel="noopener noreferrer">
                    {copy.buy}
                  </a>
                ) : (
                  <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={pick.href}>
                    {copy.open}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-8">
        <ButtonLink href="/vidburdir">{lang === "en" ? "See the programme" : "Sjá dagskrána"}</ButtonLink>
      </p>
    </Container>
  );
}
