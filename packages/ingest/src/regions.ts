import { normalize } from "./text";

/**
 * Towns → regions for the "svæði" filter. Slugs are the filter values; labels are shown.
 * A town not listed here falls back to the postal code band, then to null.
 */
export const REGIONS = [
  { slug: "hofudborgarsvaedid", name: "Höfuðborgarsvæðið", nameEn: "Capital region" },
  { slug: "reykjanes", name: "Reykjanes", nameEn: "Reykjanes" },
  { slug: "vesturland", name: "Vesturland", nameEn: "West" },
  { slug: "vestfirdir", name: "Vestfirðir", nameEn: "Westfjords" },
  { slug: "nordurland", name: "Norðurland", nameEn: "North" },
  { slug: "austurland", name: "Austurland", nameEn: "East" },
  { slug: "sudurland", name: "Suðurland", nameEn: "South" },
] as const;

export type RegionSlug = (typeof REGIONS)[number]["slug"];

const TOWNS: Record<string, RegionSlug> = {
  reykjavik: "hofudborgarsvaedid", kopavogur: "hofudborgarsvaedid", kopavogi: "hofudborgarsvaedid", hafnarfjordur: "hofudborgarsvaedid", hafnarfirdi: "hofudborgarsvaedid",
  gardabaer: "hofudborgarsvaedid", gardabae: "hofudborgarsvaedid", mosfellsbaer: "hofudborgarsvaedid", mosfellsbae: "hofudborgarsvaedid", seltjarnarnes: "hofudborgarsvaedid", kjosarhreppur: "hofudborgarsvaedid",
  reykjanesbaer: "reykjanes", keflavik: "reykjanes", njardvik: "reykjanes", grindavik: "reykjanes", sandgerdi: "reykjanes", gardur: "reykjanes", vogar: "reykjanes", sudurnesjabaer: "reykjanes",
  akranes: "vesturland", akranesi: "vesturland", borgarnes: "vesturland", borgarnesi: "vesturland", stykkisholmur: "vesturland", stykkisholmi: "vesturland", grundarfjordur: "vesturland", olafsvik: "vesturland", snaefellsbaer: "vesturland", hvanneyri: "vesturland", reykholt: "vesturland", budardalur: "vesturland",
  isafjordur: "vestfirdir", isafirdi: "vestfirdir", bolungarvik: "vestfirdir", flateyri: "vestfirdir", sudavik: "vestfirdir", patreksfjordur: "vestfirdir", thingeyri: "vestfirdir", holmavik: "vestfirdir", sudureyri: "vestfirdir", bildudalur: "vestfirdir", talknafjordur: "vestfirdir",
  akureyri: "nordurland", husavik: "nordurland", dalvik: "nordurland", olafsfjordur: "nordurland", siglufjordur: "nordurland", saudarkrokur: "nordurland", blonduos: "nordurland", blondosi: "nordurland", skagastrond: "nordurland", hvammstangi: "nordurland",
  myvatn: "nordurland", myvatnssveit: "nordurland", eyjafirdi: "nordurland", eyjafjordur: "nordurland", hofsos: "nordurland", varmahlid: "nordurland", grenivik: "nordurland", laugar: "nordurland", kopasker: "nordurland", raufarhofn: "nordurland", thorshofn: "nordurland", hrisey: "nordurland", grimsey: "nordurland", svalbardseyri: "nordurland", hjalteyri: "nordurland", reykjahlid: "nordurland",
  egilsstadir: "austurland", egilsstodum: "austurland", seydisfjordur: "austurland", seydisfirdi: "austurland", reydarfjordur: "austurland", eskifjordur: "austurland", neskaupstadur: "austurland", faskrudsfjordur: "austurland", stodvarfjordur: "austurland", djupivogur: "austurland", vopnafjordur: "austurland", borgarfjordur: "austurland", hofn: "austurland", fjardabyggd: "austurland",
  selfoss: "sudurland", selfossi: "sudurland", hveragerdi: "sudurland", hvolsvollur: "sudurland", hvolsvelli: "sudurland", hella: "sudurland", vik: "sudurland", eyrarbakki: "sudurland", eyrarbakka: "sudurland", stokkseyri: "sudurland", thorlakshofn: "sudurland", vestmannaeyjar: "sudurland", vestmannaeyjum: "sudurland", fludir: "sudurland", laugarvatn: "sudurland", kirkjubaejarklaustur: "sudurland", reykholt_sudurland: "sudurland", skogar: "sudurland", arborg: "sudurland",
};

/** Postal code bands, when the town is unknown. */
function byPostal(postal: string | null | undefined): RegionSlug | null {
  const n = Number(String(postal ?? "").trim().slice(0, 3));
  if (!n) return null;
  if (n >= 100 && n <= 299) return "hofudborgarsvaedid";
  if (n >= 230 && n <= 262) return "reykjanes";
  if (n >= 300 && n <= 380) return "vesturland";
  if (n >= 400 && n <= 524) return "vestfirdir";
  if (n >= 530 && n <= 690) return "nordurland";
  if (n >= 700 && n <= 785) return "austurland";
  if (n >= 800 && n <= 900) return "sudurland";
  return null;
}

export function regionFor(city: string | null | undefined, postal?: string | null): RegionSlug | null {
  const key = normalize(city ?? "").replace(/\s+/g, " ").trim();
  if (key) {
    const hit = TOWNS[key] ?? TOWNS[key.split(" ")[0]!];
    if (hit) return hit;
  }
  // Postal codes 230–262 are Reykjanes even though they sit inside the capital-area band above.
  const p = Number(String(postal ?? "").trim().slice(0, 3));
  if (p >= 230 && p <= 262) return "reykjanes";
  return byPostal(postal);
}

export function regionName(slug: string | null | undefined, lang: "is" | "en" = "is"): string | null {
  const r = REGIONS.find((x) => x.slug === slug);
  return r ? (lang === "en" ? r.nameEn : r.name) : null;
}
