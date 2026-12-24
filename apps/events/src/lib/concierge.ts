import { applyIntent, parseIntent, type Intent } from "./intent";
import type { EventFilters } from "./filters";
import type { Lang } from "./i18n";
import { say } from "./say";
import type { WhenKey } from "./time";

export type ConciergePick = {
  title: string;
  when: string;
  place: string | null;
  price: string | null;
  /** Link to the original seller when we have one, otherwise the listing page. */
  href: string;
  external: boolean;
};

export type ConciergePlan = {
  intent: Intent;
  filters: EventFilters;
  dinner: boolean;
};

/** Turn a visitor message into listing filters. The reply may only use listings the search returns. */
export function planFromMessage(message: string): ConciergePlan {
  const intent = parseIntent(message);
  const when: WhenKey = intent.when ?? "ikvold";
  const filters = applyIntent({ when, sort: "mikilvaegt", limit: 6, page: 1 }, intent);
  return { intent, filters: { ...filters, when }, dinner: intent.dinner };
}

export function conciergeCopy(lang: Lang) {
  return {
    title: say(lang, "Skipuleggja kvöld", "Plan an evening"),
    intro: say(lang, "Spurðu um tónleika, leiksýningu eða bíó. Svarið notar aðeins birta viðburði og vísar þér á upprunalegu síðuna til að kaupa.", "Ask for a concert, a play or a film. The reply uses published listings only, and sends you to the original site to buy."),
    label: say(lang, "Hvað viltu gera?", "What do you want to do?"),
    placeholder: say(lang, "Til dæmis tónleikar í kvöld", "For example, a concert tonight"),
    submit: say(lang, "Skipuleggja", "Plan"),
    empty: say(lang, "Enginn birtur viðburður passar. Prófaðu annan tíma eða styttri setningu.", "No published listing matches that. Try another time or a shorter phrase."),
    dinner: say(lang, "Veitingastaðir með eigin vef eru á síðunni Matur og drykkur. Borð eru ekki bókuð hér.", "Restaurants with their own website are on the Food and drink page. Tables are not booked here."),
    buy: say(lang, "Kaupa á upprunalegu síðunni", "Buy on the original site"),
    open: say(lang, "Opna viðburðinn", "Open the listing"),
    staging: say(lang, "Leit hjá bókunaraðila, engin frátekt og engin skilaboð send.", "Partner search, no hold and no message sent."),
  };
}
