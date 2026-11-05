import { matches, teams, type Database } from "@midar/db";
import { sql } from "drizzle-orm";
import { slugify } from "./slug";
import type { IngestMatch, IngestTeam } from "./types";

/**
 * Teams and fixtures. A team is identified per sport by its federation id when the source gives
 * one, else by the slug of its name. Crest URLs are kept on the team; the image pipeline stores a
 * copy (teams.crest_image_id). Fixtures are one row per match event.
 */
export async function upsertTeam(db: Database, sport: IngestMatch["sport"], t: IngestTeam, national = false): Promise<string> {
  const slug = slugify(t.name) || `lid-${sport}`;
  if (t.externalId) {
    const [byExt] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(sql`${teams.sport} = ${sport} and ${teams.externalId} = ${t.externalId}`)
      .limit(1);
    if (byExt) {
      await db
        .update(teams)
        .set({ crestUrl: sql`coalesce(${teams.crestUrl}, ${t.crestUrl ?? null})`, national: sql`${teams.national} or ${national}` })
        .where(sql`${teams.id} = ${byExt.id}`);
      return byExt.id;
    }
  }
  const [row] = await db
    .insert(teams)
    .values({ sport, name: t.name.trim(), slug, externalId: t.externalId ?? null, crestUrl: t.crestUrl ?? null, national })
    .onConflictDoUpdate({
      target: [teams.sport, teams.slug],
      set: {
        externalId: sql`coalesce(${teams.externalId}, excluded.external_id)`,
        crestUrl: sql`coalesce(${teams.crestUrl}, excluded.crest_url)`,
        national: sql`${teams.national} or excluded.national`,
      },
    })
    .returning({ id: teams.id });
  return row!.id;
}

export function competitionKey(name: string | undefined): string | null {
  if (!name) return null;
  return slugify(name.replace(/\s+\d{4}(\/\d{2,4})?\s*$/, "")) || null;
}

export async function upsertMatch(db: Database, eventId: string, m: IngestMatch): Promise<void> {
  const [homeId, awayId] = await Promise.all([upsertTeam(db, m.sport, m.home, m.national), upsertTeam(db, m.sport, m.away, m.national)]);
  const values = {
    sport: m.sport,
    competition: m.competition ?? null,
    competitionKey: competitionKey(m.competition),
    homeTeamId: homeId,
    awayTeamId: awayId,
    homeScore: m.homeScore ?? null,
    awayScore: m.awayScore ?? null,
    result: m.result ?? (m.homeScore != null && m.awayScore != null ? "finished" : "scheduled"),
    round: m.round ?? null,
    national: m.national ?? false,
  };
  await db
    .insert(matches)
    .values({ eventId, ...values })
    .onConflictDoUpdate({ target: matches.eventId, set: values });
}
