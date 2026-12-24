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

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ plan?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  return {
    title: en ? "Saved events on this device, no account needed" : "Vistaðir viðburðir á þessu tæki, án reiknings",
    description: en ? "Events you have saved on this device. No account needed." : "Viðburðir sem þú hefur vistað á þessu tæki. Engin innskráning.",
    openGraph: openGraph({ path: "/vistad", lang }),
    robots: { index: false },
  };
}

export default async function SavedPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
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
        eyebrow={en ? "On this device" : "Á þessu tæki"}
        sub={
          n
            ? en
              ? `${n} saved ${n === 1 ? "event" : "events"}.`
              : `${n} ${plural(n, "vistaður viðburður", "vistaðir viðburðir")}.`
            : en
              ? "Events you save with the heart show up here, on this device, without an account."
              : "Viðburðir sem þú vistar með hjartanu birtast hér, á þessu tæki, án innskráningar."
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
        <EmptyState title={en ? "Nothing saved yet. Tap the heart on any event to save it here." : "Ekkert vistað enn. Ýttu á hjartað á viðburði til að vista hann hér."}>
          <ButtonLink href="/vidburdir" className="mt-2">
            {en ? "Browse events" : "Skoða viðburði"}
          </ButtonLink>
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">{en ? "Saved events" : "Vistaðir viðburðir"}</h2>
          <EventGrid events={items} lang={lang} priorityCount={4} now={now} />
          {upcoming.length ? <PlanBuilder events={upcoming.map((e) => ({ id: e.id, title: eventTitle(e, lang), when: formatWhen(e.nextStart, now, lang, e.allDay) }))} /> : null}
        </>
      )}
    </Container>
  );
}
