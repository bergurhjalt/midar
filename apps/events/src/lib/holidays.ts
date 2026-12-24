/**
 * Public holidays whose municipality or venue hours we have checked.
 * OSM opening_hours does not carry holiday hours. On a listed date those hours are treated as
 * unknown. This table stays empty until a reviewed source states the dates: none were curated
 * for this change, so OSM hours are used as stored.
 */
export const CURATED_HOLIDAYS: readonly string[] = [];

export function isCuratedHoliday(day: string): boolean {
  return CURATED_HOLIDAYS.includes(day);
}
