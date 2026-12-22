import { atTime, clockTime } from "../text";
import type { IngestEvent } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * HSÍ (Handknattleikssamband Íslands), the handball federation. Its "Næstu leikir" page fills
 * itself from the site's own JSON route `/api/hsi/matches/M/upcoming?months=1` (M = meistaraflokkur,
 * senior teams): date, time, competition, hall, home and away team. One request per run. Each
 * match is one event. European away games played abroad (the hall field is a country) are skipped.
 * Club crests come from the site's own `/logo/team/<club id>` route (WebP; 406 for unknown ids).
 *
 * DISABLED since 2026-12-22: hsi.is's robots.txt now has `Disallow: /api/`, and every public
 * fixture page (/naestu-leikir, /tournament/<id>, /leikir-felaga, the front page) is an empty
 * container its scripts fill from /api/, so no allowed page carries the fixtures. The adapter is
 * kept registered for its label and policy; stored matches expire naturally. INGEST.md has the
 * request to HSÍ for permission or a feed. Re-enable only with their written permission or a feed.
 */

const BASE = "https://www.hsi.is";
const crestOf = (id?: string) => (id && /^\d+$/.test(id) && id !== "0" ? `${BASE}/logo/team/${id}` : undefined);

type Match = {
  MATCH_ID: string;
  GAMES_ACTUAL_MATCHDAY?: string;
  GAMES_MATCHDAY_TIME?: string;
  TOURNAMENT_SHORT_NAME?: string;
  TOURNAMENT_CLASS_NAME?: string;
  PLAYING_FIELD_NAME?: string;
  HOME?: string;
  GUESTS?: string;
  CLUB_HOME_ID?: string;
  CLUB_GUEST_ID?: string;
  TOURNAMENT_ID?: string;
};

const ABROAD = /^(slóvenía|ungverjaland|spánn|danmörk|portúgal|frakkland|þýskaland|noregur|svíþjóð|færeyjar|pólland|króatía|serbía|svartfjallaland|norður-makedónía|austurríki|sviss|ítalía|grikkland|tékkland|slóvakía|rúmenía|holland|belgía|bosnía|litháen|lettland|eistland|finnland|tyrkland|úkraína|ísrael|kósóvó|georgía|bretland|england|lúxemborg|búlgaría|svartfjallaland)$/i;

export async function* fetchHsi(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const res = await ctx.http.getJson<{ data?: Match[] }>(`${BASE}/api/hsi/matches/M/upcoming?months=1`);
  const matches = Array.isArray(res?.data) ? res.data : [];
  ctx.log(`${matches.length} upcoming senior matches`);
  if (!Array.isArray(res?.data)) throw new Error("hsi.is upcoming matches: unexpected response shape");

  let yielded = 0;
  let abroad = 0;
  for (const m of matches) {
    const field = (m.PLAYING_FIELD_NAME ?? "").trim();
    if (!m.MATCH_ID || !m.HOME || !m.GUESTS || !m.GAMES_ACTUAL_MATCHDAY) continue;
    if (!field || field === "undefined" || ABROAD.test(field)) {
      abroad++;
      continue;
    }
    // No match time yet: a date with no clock time (all day), never a made-up 00:00 start.
    const time = clockTime(m.GAMES_MATCHDAY_TIME);
    const startsAt = atTime(m.GAMES_ACTUAL_MATCHDAY, time);
    if (!startsAt || startsAt.getTime() < ctx.now.getTime() - 3 * 3_600_000) continue;
    const competition = (m.TOURNAMENT_SHORT_NAME ?? "").trim();
    const home = m.HOME.trim();
    const guests = m.GUESTS.trim();
    const ev: IngestEvent = {
      source: hsi.name,
      externalId: m.MATCH_ID,
      title: `${home} – ${guests}${competition ? ` (${competition})` : ""}`,
      url: `${BASE}/match/${m.MATCH_ID}`,
      description: `Handbolti${competition ? `, ${competition}` : ""}: ${home} tekur á móti ${guests} í ${field}.`,
      venue: { name: field },
      organizer: { name: home },
      categories: [{ slug: "ithrottir", name: "Íþróttir" }],
      kind: "match",
      match: {
        sport: "handball",
        competition: competition || undefined,
        home: { name: home, externalId: m.CLUB_HOME_ID, crestUrl: crestOf(m.CLUB_HOME_ID) },
        away: { name: guests, externalId: m.CLUB_GUEST_ID, crestUrl: crestOf(m.CLUB_GUEST_ID) },
        national: /landslið|national/i.test(m.TOURNAMENT_CLASS_NAME ?? "") || /^(Ísland|Iceland)$/i.test(home),
      },
      occurrences: [time ? { startsAt, endsAt: new Date(startsAt.getTime() + 105 * 60_000) } : { startsAt, allDay: true }],
      raw: { id: m.MATCH_ID, day: m.GAMES_ACTUAL_MATCHDAY, time: m.GAMES_MATCHDAY_TIME, competition, field, home, guests, cls: m.TOURNAMENT_CLASS_NAME },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
  if (abroad) ctx.log(`${abroad} matches abroad or without a hall skipped`);
}

export const hsi: Adapter = {
  name: "hsi.is",
  label: "HSÍ (handbolti)",
  homepage: `${BASE}/naestu-leikir`,
  method: "api",
  contentPolicy: "full",
  policyReason: "Leikjadagskrá sambandsins sjálfs; staðreyndir um leiki og merki félaganna.",
  description: "Næstu leikir meistaraflokka í handbolta (Olís-deildir, Grill 66, 2. deild, bikar, Evrópuleikir á Íslandi) úr JSON-leið hsi.is, með merkjum félaganna.",
  expectedEvents: "80–160 leikir á mánuði yfir tímabilið",
  disabled: "robots.txt á hsi.is bannar /api/ og engin leyfð síða sýnir leikina. Beðið um leyfi eða gagnastraum frá HSÍ (sjá INGEST.md).",
  fetch: fetchHsi,
};
