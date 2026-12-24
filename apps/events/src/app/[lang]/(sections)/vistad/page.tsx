import type { Metadata } from "next";
import { EventGrid } from "@/components/cards/event-card";
import { PlanBuilder } from "@/components/plan-builder";
import { ButtonLink, Container, EmptyState, PageTitle } from "@/components/ui";
import { plural } from "@/lib/format";
import { eventTitle, t, toLang } from "@/lib/i18n";
import { openGraph } from "@/lib/seo";
import { formatWhen } from "@/lib/time";
import { listSavedEvents } from "@/server/data/saved";
import { readDeviceId } from "@/server/device";
import { say } from "@/lib/say";
import type { Lang } from "@/lib/locale";

function savedEventsLine(lang: Lang, n: number): string {
  if (lang === "pl") {
    const rule = new Intl.PluralRules("pl").select(n);
    const template = rule === "one" ? "{n} zapisane wydarzenie." : rule === "few" ? "{n} zapisane wydarzenia." : "{n} zapisanych wydarzeń.";
    return template.replace("{n}", String(n));
  }
  return say(lang, "{n} vistaðir viðburðir.", n === 1 ? "{n} saved event." : "{n} saved events.", { n });
}

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ plan?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Vistaðir viðburðir á þessu tæki, án reiknings", "Saved events on this device, no account needed"),
    description: say(lang, "Viðburðir sem þú hefur vistað á þessu tæki. Engin innskráning.", "Events you have saved on this device. No account needed."),
    openGraph: openGraph({ path: "/vistad", lang }),
    robots: { index: false },
  };
}

export default async function SavedPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const { plan } = await searchParams;
  const deviceId = await readDeviceId();
  const items = deviceId ? await listSavedEvents(deviceId) : [];
  const n = items.length;
  const now = new Date();
  const upcoming = items.filter((e) => e.nextStart >= now);
  return (
    <Container>
      <PageTitle
        eyebrow={say(lang, "Á þessu tæki", "On this device")}
        sub={
          n
            ? lang === "is"
              ? `${n} ${plural(n, "vistaður viðburður", "vistaðir viðburðir")}.`
              : savedEventsLine(lang, n)
            : say(lang, "Viðburðir sem þú vistar með hjartanu birtast hér, á þessu tæki, án innskráningar.", "Events you save with the heart show up here, on this device, without an account.")
        }
      >
        {s.nav.saved}
      </PageTitle>
      {plan === "villa" ? (
        <p role="alert" className="mb-6 text-red-text">
          {s.tryAgain}
        </p>
      ) : null}
      {n === 0 ? (
        <EmptyState title={say(lang, "Ekkert vistað enn. Ýttu á hjartað á viðburði til að vista hann hér.", "Nothing saved yet. Tap the heart on any event to save it here.")}>
          <ButtonLink href="/vidburdir" className="mt-2">
            {say(lang, "Skoða viðburði", "Browse events")}
          </ButtonLink>
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">{say(lang, "Vistaðir viðburðir", "Saved events")}</h2>
          <EventGrid events={items} lang={lang} priorityCount={4} now={now} />
          {upcoming.length ? <PlanBuilder events={upcoming.map((e) => ({ id: e.id, title: eventTitle(e, lang), when: formatWhen(e.nextStart, now, lang, e.allDay) }))} /> : null}
        </>
      )}
    </Container>
  );
}
