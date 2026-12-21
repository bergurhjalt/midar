import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { arvoStatus, searchArvo } from "@/server/partners/arvo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }> };

function arvoDevEnabled() {
  return process.env.ARVO_CONCIERGE === "1" && process.env.VERCEL_ENV !== "production" && arvoStatus().configured;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Halls and meeting rooms" : "Veislusalir og fundarherbergi",
    description: lang === "en" ? "Halls and meeting rooms, shown only from a staging search in development." : "Veislusalir og fundarherbergi, aðeins úr staging-leit í þróun.",
    alternates: alternates("/salir", lang),
    robots: { index: false, follow: true },
  };
}

export default async function HallsPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const venues = arvoDevEnabled() ? await searchArvo({ category: "venue", limit: 20 }).catch(() => []) : [];
  return (
    <Container>
      <PageTitle sub={en ? "A price appears only when the source states one. Availability is not shown." : "Verð sést aðeins þegar heimildin nefnir það. Framboð er ekki birt."}>
        {en ? "Halls and meeting rooms" : "Veislusalir og fundarherbergi"}
      </PageTitle>
      {venues.length === 0 ? (
        <p className="mt-6">{en ? "Halls are not listed on the public site yet." : "Salir eru ekki á opinberu síðunni enn."}</p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          <li className="text-sm text-ink-2 sm:col-span-2">{en ? "Staging search. No hold and no message sent." : "Leit á staging. Engin frátekt og engin skilaboð send."}</li>
          {venues.map((venue) => (
            <li key={venue.key} className="border border-line p-4">
              <p className="font-semibold">{venue.name}</p>
              {venue.town ? <p className="mt-1 text-sm text-ink-2">{venue.town}</p> : null}
              {venue.priceFrom ? <p className="mt-1 text-sm">{en ? `From ISK ${venue.priceFrom.toLocaleString("en-IS")}` : `Frá ${venue.priceFrom.toLocaleString("is-IS")} kr.`}</p> : null}
              {venue.profileUrl ? (
                <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={venue.profileUrl} rel="noopener noreferrer">
                  {en ? "Venue page" : "Síða staðarins"}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
