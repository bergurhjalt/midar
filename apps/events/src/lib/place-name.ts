const NOMINATIVE: Record<string, string> = {
  egilsstöðum: "Egilsstaðir",
  vestmannaeyjum: "Vestmannaeyjar",
  keflavik: "Keflavík",
  skagastrond: "Skagaströnd",
  grundarfjordur: "Grundarfjörður",
  búdardalur: "Búðardalur",
  búðardal: "Búðardalur",
  snæfellsbæ: "Snæfellsbær",
  mosfellsbæ: "Mosfellsbær",
  "vík í mýrdal": "Vík",
};

const PREPOSITIONS = new Set(["í", "á", "að", "frá", "til", "um", "við", "úr", "hjá", "með", "af", "undir", "yfir"]);

/** Nominative place name. Dative and spelling variants collapse to one chip. */
export function placeName(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const mapped = NOMINATIVE[trimmed.toLocaleLowerCase("is")];
  if (mapped) return mapped;
  if (trimmed === trimmed.toLocaleLowerCase("is")) return trimmed.charAt(0).toLocaleUpperCase("is-IS") + trimmed.slice(1);
  return trimmed;
}

/** Street, then postcode and town with no comma between them. */
export function formatAddress(street: string | null | undefined, housenumber: string | null | undefined, postcode: string | null | undefined, city: string | null | undefined): string {
  const line = [street, housenumber].filter(Boolean).join(" ");
  const town = [postcode, placeName(city)].filter(Boolean).join(" ");
  return [line || null, town || null].filter(Boolean).join(", ");
}

/** Icelandic prepositions stay lowercase unless they start the name. */
export function displayName(name: string): string {
  return name
    .split(/(\s+)/)
    .map((part, index) => (index > 0 && PREPOSITIONS.has(part.toLocaleLowerCase("is")) ? part.toLocaleLowerCase("is") : part))
    .join("");
}

const NEAR = ["Reykjavík", "Kópavogur", "Hafnarfjörður", "Garðabær", "Mosfellsbær", "Reykjanesbær", "Keflavík", "Akranes", "Selfoss", "Akureyri"];

/** Reykjavík first, then the capital area and the larger towns. */
export function rankAreas(cities: Array<string | null | undefined>, limit = 8): string[] {
  const counts = new Map<string, number>();
  for (const city of cities) {
    const name = placeName(city);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.keys()]
    .sort((a, b) => {
      const ia = NEAR.indexOf(a);
      const ib = NEAR.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 50 : ia) - (ib === -1 ? 50 : ib);
      return (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b, "is");
    })
    .slice(0, limit);
}

function placeFold(part: string): string {
  return part.normalize("NFC").toLocaleLowerCase("is").replace(/\s+/g, " ").trim();
}

/**
 * One place line for a card: the venue names, then the town only when no name already says it.
 * "Ráðhústorg, Akureyri" and "Akureyri" give "Ráðhústorg, Akureyri", never "Ráðhústorg, Akureyri · Akureyri".
 * A name that is only the town is dropped when another name already ends with it.
 */
export function formatPlace(names: string | readonly (string | null | undefined)[] | null | undefined, city?: string | null): string {
  const list = (typeof names === "string" ? names.split(" · ") : names ?? [])
    .map((name) => name?.trim())
    .filter((name): name is string => Boolean(name));
  const parts = (name: string) => name.split(/\s*,\s*/).map(placeFold);
  const kept: string[] = [];
  for (const name of list) {
    const folded = placeFold(name);
    if (kept.some((other) => placeFold(other) === folded)) continue;
    // A bare town after "Venue, Town": the town is already on the line.
    if (kept.some((other) => parts(other).includes(folded))) continue;
    // "Venue, Town" after a bare "Town": replace the bare town.
    const bare = kept.findIndex((other) => parts(name).includes(placeFold(other)));
    if (bare !== -1) kept.splice(bare, 1);
    kept.push(name);
  }
  const town = placeName(city);
  if (town && !kept.some((name) => parts(name).includes(placeFold(town)) || placeFold(name).includes(placeFold(town)))) kept.push(town);
  return kept.join(" · ");
}

/** The town to print after a linked venue name, by formatPlace's rules; null when the name already says it. */
export function townSuffix(venueName: string | null | undefined, city: string | null | undefined): string | null {
  if (!venueName) return placeName(city) ?? null;
  const line = formatPlace(venueName, city);
  const prefix = `${venueName.trim()} · `;
  return line.startsWith(prefix) ? line.slice(prefix.length) || null : null;
}
