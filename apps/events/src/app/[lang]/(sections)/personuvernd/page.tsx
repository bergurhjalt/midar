import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 86400;

type Props = { params: Promise<{ lang: string }> };

/** Marks a statement the code cannot confirm. Kept visible until the owner confirms or corrects it. */
function Unconfirmed() {
  return <strong className="ml-1 rounded-xs bg-paper-3 px-1 text-xs font-semibold uppercase tracking-wide">ÓSTAÐFEST</strong>;
}

type Section = { h: string; body: Array<{ text: string; unconfirmed?: boolean }> };

/*
 * Written from the code alone (December 2026): cookies in server/device.ts, lib/saved-flag.ts and
 * proxy.ts; local storage in components/theme-toggle.tsx; stored data in packages/db/src/schema.ts;
 * email in server/email/provider.ts; requests to other sites in components/map. Anything the code
 * cannot show (who runs the site, hosting, retention by policy) is marked ÓSTAÐFEST.
 */
const COPY: { is: { title: string; intro: string; sections: Section[] }; en: { title: string; intro: string; sections: Section[] } } = {
  is: {
    title: "Persónuvernd",
    intro: "Hér stendur hvað vefurinn geymir og sendir, eins og kóðinn gerir það í dag. Það sem kóðinn getur ekki staðfest er merkt.",
    sections: [
      {
        h: "Ábyrgðaraðili",
        body: [{ text: "Hver rekur vefinn og hvernig á að hafa samband vegna persónuupplýsinga.", unconfirmed: true }],
      },
      {
        h: "Vafrakökur",
        body: [
          { text: "midar_device: handahófskennt auðkenni tækis. Verður til þegar þú vistar viðburð í fyrsta sinn. Aðeins þjónninn les hana (httpOnly). Gildir í tvö ár." },
          { text: "midar_saved: segir vefnum að sækja vistaða viðburði. Inniheldur aðeins gildið 1. Gildir í tvö ár." },
          { text: "Engar auglýsinga- eða mælingakökur. Þess vegna er enginn kökuborði." },
        ],
      },
      {
        h: "Geymt í vafranum",
        body: [{ text: "theme: ljóst eða dökkt útlit, þegar það er valið með hnappnum á vefnum. Fer aldrei til þjónsins." }],
      },
      {
        h: "Vistaðir viðburðir",
        body: [{ text: "Listinn er geymdur á þjóninum við auðkenni tækisins (midar_device), ekki við nafn eða netfang. Ef þú eyðir kökunni sér vefurinn listann ekki lengur." }],
      },
      {
        h: "Fréttabréf og að fylgja",
        body: [
          { text: "Þegar þú skráir þig geymum við netfangið, tungumál, svæði eða það sem þú fylgir, og hvenær þú staðfestir. Netfangið er aðeins notað fyrir þennan póst." },
          { text: "Hver póstur er skráður í póstdagbók vefsins (viðtakandi, efni, texti). Enginn póstþjónn er tengdur í kóðanum: póstur fer ekki út af þjóninum fyrr en hann verður tengdur." },
          { text: "Afskráning er í hverjum pósti og á síðunni Áskrift. Hvort og hvenær gögnum er eytt eftir afskráningu.", unconfirmed: true },
        ],
      },
      {
        h: "Innsendir viðburðir",
        body: [{ text: "Við geymum það sem þú skrifar í formið, netfangið (birtist ekki) og myndina ef þú sendir hana. Til að hindra ruslpóst er geymdur dulkóðaður lykill dagsins, ekki IP-tala." }],
      },
      {
        h: "Talning á áhuga",
        body: [
          { text: "Þegar viðburður er skoðaður, vistaður eða smellt er á miða er skráður dulkóðaður lykill dagsins (af auðkenni tækisins, eða af IP-tölu og vafra ef kakan er ekki til). Hrá IP-tala er ekki geymd og nýr dagur gefur nýjan lykil." },
          { text: "Þessum færslum er eytt eftir 30 daga." },
        ],
      },
      {
        h: "Talning á Kvöldið þitt",
        body: [
          { text: "Þegar kvöldplan er opnað, skipt er um stað, plani er deilt eða það sett í dagatal er skráður sami dulkóðaði lykill dagsins og við talningu á áhuga. Engin ný vafarakaka. Hrá IP-tala er ekki geymd." },
          { text: "Þessum færslum er eytt eftir 400 daga." },
        ],
      },
      {
        h: "Talning á veðri og norðurljósum",
        body: [
          { text: "Þegar veðurlínan eða norðurljósaborðinn sést, eða smellt er á dimman stað, er skráður sami dulkóðaði lykill dagsins. Engin ný vafarakaka. Staðsetning gestsins er ekki send á þjóninn: svæðið er það sem þú velur á síðunni." },
          { text: "Þessum færslum er eytt eftir 400 daga." },
        ],
      },
      {
        h: "Aðrir aðilar",
        body: [
          { text: "Kort: þegar þú opnar kort sækir vafrinn kortaflísar frá OpenStreetMap (tile.openstreetmap.org), sem sér þá IP-tölu þína." },
          { text: "Veðurspá og norðurljósaspá eru sóttar af þjóni miðar frá Veðurstofu Íslands, ekki af vafranum. NOAA er aðeins varaleið fyrir norðurljós." },
          { text: "Myndir af viðburðum eru geymdar í Vercel Blob og sóttar þaðan." },
          { text: "Miðar og borðapantanir opnast á vef söluaðilans, sem hefur sína eigin persónuverndarstefnu." },
          { text: "Hýsing vefsins og gagnagrunns.", unconfirmed: true },
          { text: "Leturgerðir eru hýstar á vefnum sjálfum, ekki sóttar til Google." },
        ],
      },
    ],
  },
  en: {
    title: "Privacy",
    intro: "What this site stores and sends, as the code does it today. Anything the code cannot confirm is marked.",
    sections: [
      {
        h: "Who is responsible",
        body: [{ text: "Who runs the site and how to get in touch about personal data.", unconfirmed: true }],
      },
      {
        h: "Cookies",
        body: [
          { text: "midar_device: a random device id. Created the first time you save an event. Only the server reads it (httpOnly). Lasts two years." },
          { text: "midar_saved: tells the site to load your saved events. Holds only the value 1. Lasts two years." },
          { text: "No advertising or tracking cookies, which is why there is no cookie banner." },
        ],
      },
      {
        h: "Stored in your browser",
        body: [{ text: "theme: light or dark, when chosen with the button on the site. Never sent to the server." }],
      },
      {
        h: "Saved events",
        body: [{ text: "The list is stored on the server against the device id (midar_device), not a name or email. If you delete the cookie, the site no longer sees the list." }],
      },
      {
        h: "Newsletter and follows",
        body: [
          { text: "When you sign up we store the address, language, region or what you follow, and when you confirmed. The address is only used for that email." },
          { text: "Every message is written to the site's mail log (recipient, subject, text). No mail service is connected in the code: nothing leaves the server until one is." },
          { text: "Every email has an unsubscribe link, and so does the Subscription page. Whether and when data is deleted after unsubscribing.", unconfirmed: true },
        ],
      },
      {
        h: "Submitted events",
        body: [{ text: "We store what you write in the form, your email (not published) and the image if you send one. Against spam, a keyed hash for the day is stored, not your IP address." }],
      },
      {
        h: "Counting interest",
        body: [
          { text: "When an event is viewed, saved or its ticket link clicked, a keyed hash for the day is recorded (of the device id, or of IP address and browser when there is no cookie). The raw IP is not stored and each day gives a new hash." },
          { text: "These records are deleted after 30 days." },
        ],
      },
      {
        h: "Counting Your evening",
        body: [
          { text: "When an evening plan is opened, a place is swapped, a plan is shared or added to a calendar, the same keyed hash for the day is stored as for interest counts. No new cookie. The raw IP is not stored." },
          { text: "These records are deleted after 400 days." },
        ],
      },
      {
        h: "Counting weather and northern lights",
        body: [
          { text: "When the weather line or the northern lights banner is shown, or a darker spot is clicked, the same keyed hash for the day is stored. No new cookie. The visitor location is not sent to the server: the area is the one chosen on the page." },
          { text: "These records are deleted after 400 days." },
        ],
      },
      {
        h: "Other parties",
        body: [
          { text: "Maps: when you open a map, your browser loads map tiles from OpenStreetMap (tile.openstreetmap.org), which sees your IP address." },
          { text: "The weather and aurora forecasts are fetched by the miðar server from the Icelandic Met Office, not by the browser. NOAA is only a fallback for aurora." },
          { text: "Event pictures are stored in and loaded from Vercel Blob." },
          { text: "Tickets and table bookings open on the seller's site, which has its own privacy policy." },
          { text: "Where the site and database are hosted.", unconfirmed: true },
          { text: "Fonts are served from this site, not loaded from Google." },
        ],
      },
    ],
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Persónuvernd á miðar: hvaða gögn við geymum hér", "Privacy on miðar: what we store and why we store it"), description: forLang(lang, COPY).intro, alternates: alternates("/personuvernd", lang) };
}

export default async function PrivacyPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  return (
    <Container className="max-w-[65ch]">
      <PageTitle sub={c.intro}>{c.title}</PageTitle>
      {c.sections.map((sec, i) => (
        <section key={sec.h} aria-labelledby={`p-${i}`} className="mt-8">
          <h2 id={`p-${i}`} className="plakat border-b-2 border-ink pb-2 text-2xl">
            {sec.h}
          </h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed">
            {sec.body.map((b) => (
              <li key={b.text}>
                {b.text}
                {b.unconfirmed ? <Unconfirmed /> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Container>
  );
}
