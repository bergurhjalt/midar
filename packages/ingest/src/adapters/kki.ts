import { atTime, clockTime, parseReykjavikIso } from "../text";
import type { IngestEvent } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * KKÍ (Körfuknattleikssamband Íslands), the basketball federation. kki.is itself carries no
 * fixtures in its HTML: schedules, results and standings come from the federation's data vendor
 * (Baskethotel, embedded as widgets with a client key), so there is nothing to read without a key.
 *
 * This adapter is ready for the key. It reads a JSON fixtures feed from `KKI_API_URL` with
 * `KKI_API_KEY` sent as a bearer token (or as `?key=` when `KKI_API_KEY_PARAM` names a query
 * parameter), and accepts the common field spellings of the Baskethotel / Genius Sports game feeds
 * as well as a plain shape KKÍ may export themselves. See INGEST.md, "KKÍ: applying for API access".
 * Without the variables the run yields nothing and is marked partial, so no stored match is cancelled.
 */

const HOME = "https://www.kki.is";

type AnyGame = Record<string, unknown>;

const str = (g: AnyGame, ...keys: string[]): string | undefined => {
  for (const k of keys) {
    const v = k.split(".").reduce<unknown>((o, part) => (o && typeof o === "object" ? (o as AnyGame)[part] : undefined), g);
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number") return String(v);
  }
  return undefined;
};
const num = (g: AnyGame, ...keys: string[]): number | undefined => {
  const v = str(g, ...keys);
  return v != null && /^\d+$/.test(v) ? Number(v) : undefined;
};

/** One game in any of the shapes we expect; `undefined` when the essentials are missing. */
export function normaliseGame(g: AnyGame, now: Date): IngestEvent | undefined {
  const id = str(g, "id", "gameId", "matchId", "match_id", "GAME_ID", "externalId");
  const home = str(g, "homeTeam.name", "home.name", "homeTeamName", "home_team", "HOME", "competitors.0.name");
  const away = str(g, "awayTeam.name", "away.name", "awayTeamName", "away_team", "GUESTS", "competitors.1.name");
  const iso = str(g, "startTime", "start_time", "startDate", "date", "scheduledAt", "matchTime", "GAMES_ACTUAL_MATCHDAY");
  if (!id || !home || !away || !iso) return undefined;
  let startsAt: Date | undefined;
  let allDay = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const time = clockTime(str(g, "time", "startTimeLocal", "GAMES_MATCHDAY_TIME"));
    startsAt = atTime(iso, time);
    allDay = !time;
  } else startsAt = parseReykjavikIso(iso);
  if (!startsAt || startsAt.getTime() < now.getTime() - 14 * 86_400_000) return undefined;
  const competition = str(g, "competition.name", "competitionName", "league.name", "leagueName", "tournament", "TOURNAMENT_SHORT_NAME");
  const venue = str(g, "venue.name", "venueName", "arena", "hall", "PLAYING_FIELD_NAME");
  const homeScore = num(g, "homeScore", "home_score", "homeTeam.score", "score.home", "HOME_SCORE");
  const awayScore = num(g, "awayScore", "away_score", "awayTeam.score", "score.away", "GUEST_SCORE");
  const played = homeScore != null && awayScore != null && startsAt.getTime() < now.getTime();
  return {
    source: kki.name,
    externalId: id,
    title: `${home} – ${away}${competition ? ` (${competition})` : ""}`,
    url: str(g, "url", "link") ?? `${HOME}/leikir`,
    description: `Körfubolti${competition ? `, ${competition}` : ""}: ${home} ${played ? "mætti" : "tekur á móti"} ${away}${venue ? ` í ${venue}` : ""}.${played ? ` Úrslit ${homeScore}–${awayScore}.` : ""}`,
    venue: venue ? { name: venue } : undefined,
    organizer: { name: home },
    categories: [{ slug: "ithrottir", name: "Íþróttir" }],
    kind: "match",
    match: {
      sport: "basketball",
      competition,
      home: { name: home, externalId: str(g, "homeTeam.id", "home.id", "homeTeamId", "CLUB_HOME_ID"), crestUrl: str(g, "homeTeam.logo", "homeTeam.logoUrl", "home.logo", "homeTeamLogo") },
      away: { name: away, externalId: str(g, "awayTeam.id", "away.id", "awayTeamId", "CLUB_GUEST_ID"), crestUrl: str(g, "awayTeam.logo", "awayTeam.logoUrl", "away.logo", "awayTeamLogo") },
      homeScore: played ? homeScore : undefined,
      awayScore: played ? awayScore : undefined,
      result: played ? "finished" : "scheduled",
    },
    occurrences: [allDay ? { startsAt, allDay: true } : { startsAt, endsAt: new Date(startsAt.getTime() + 105 * 60_000) }],
    raw: g,
  };
}

export async function* fetchKki(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const url = process.env.KKI_API_URL;
  const key = process.env.KKI_API_KEY;
  if (!url || !key) {
    ctx.log("KKI_API_URL / KKI_API_KEY vantar: sækjum ekkert (sjá INGEST.md um umsókn um aðgang)");
    ctx.markPartial("no API key");
    return;
  }
  const param = process.env.KKI_API_KEY_PARAM;
  const target = param ? `${url}${url.includes("?") ? "&" : "?"}${encodeURIComponent(param)}=${encodeURIComponent(key)}` : url;
  // The polite client only sends a User-Agent; a bearer token needs a direct fetch, still GET and one request.
  const res = await fetch(target, { headers: param ? {} : { authorization: `Bearer ${key}`, accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`KKÍ API answered ${res.status}`);
  const body = (await res.json()) as unknown;
  const games: AnyGame[] = Array.isArray(body) ? body : ((body as AnyGame)?.games as AnyGame[]) ?? ((body as AnyGame)?.data as AnyGame[]) ?? ((body as AnyGame)?.matches as AnyGame[]) ?? [];
  ctx.log(`${games.length} games in the feed`);
  let yielded = 0;
  for (const g of games) {
    const ev = normaliseGame(g, ctx.now);
    if (!ev) continue;
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const kki: Adapter = {
  name: "kki.is",
  label: "KKÍ (körfubolti)",
  homepage: HOME,
  method: "api",
  contentPolicy: "full",
  policyReason: "Leikjadagskrá sambandsins sjálfs, sótt með aðgangslykli sem KKÍ veitir.",
  description: "Leikir og úrslit í körfubolta úr gagnaveitu KKÍ. Þarf KKI_API_URL og KKI_API_KEY; án þeirra sækir keyrslan ekkert.",
  expectedEvents: "100–250 leikir á mánuði yfir tímabilið (með lykli)",
  fetch: fetchKki,
};
