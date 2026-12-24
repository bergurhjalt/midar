import type { Lang } from "./locale";
import { say } from "./say";

const DATIVE: Record<string, string> = {
  harpa: "Hörpu",
  "bíó paradís": "Bíó Paradís",
  "bio paradis": "Bíó Paradís",
  "sambíóin kringlunni": "Sambíóunum í Kringlunni",
  "sambíóin egilshöll": "Sambíóunum í Egilshöll",
  "sambíóin akureyri": "Sambíóunum á Akureyri",
  borgarleikhúsið: "Borgarleikhúsinu",
  þjóðleikhúsið: "Þjóðleikhúsinu",
  "norræna húsið": "Norræna húsinu",
  háskólabíó: "Háskólabíói",
  tjarnarbíó: "Tjarnarbíói",
  salurinn: "Salnum",
  "laugarásbíó": "Laugarásbíói",
  smárabíó: "Smárabíói",
};

/** Dative venue name for "í …". Unknown names are returned unchanged so the sentence can be rephrased. */
export function venueDative(name: string | null | undefined): { text: string; known: boolean } {
  if (!name) return { text: "", known: false };
  const known = DATIVE[name.trim().toLocaleLowerCase("is")];
  if (known) return { text: known, known: true };
  return { text: name, known: false };
}

/** "í Hörpu" when the dative is known, otherwise the bare venue name. */
export function venueInPhrase(name: string | null | undefined, lang: Lang): string {
  if (!name) return "";
  if (lang !== "is") return say(lang, "í {name}", "at {name}", { name });
  const dative = venueDative(name);
  return dative.known ? `í ${dative.text}` : name;
}

/**
 * "Viðburðir í Hörpu" when the dative is known, otherwise "Viðburðir: Grasagarðurinn í Reykjavík".
 * The colon needs no declension, so an unknown name is never left in the nominative after "í".
 */
export function placedPhrase(prefix: string, name: string | null | undefined, lang: Lang): string {
  if (!name) return prefix;
  if (lang !== "is") return `${prefix} ${say(lang, "í {name}", "at {name}", { name })}`;
  const dative = venueDative(name);
  return dative.known ? `${prefix} í ${dative.text}` : `${prefix}: ${name}`;
}
