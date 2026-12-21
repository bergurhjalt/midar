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
