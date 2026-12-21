import { applyIntent, parseIntent, type Intent } from "./intent";
import type { EventFilters } from "./filters";
import type { Lang } from "./i18n";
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
  if (lang === "en") {
    return {
      title: "Plan an evening",
      intro: "Ask for a concert, a play or a film. The reply uses published listings only, and sends you to the original site to buy.",
      label: "What do you want to do?",
      placeholder: "For example, a concert tonight",
      submit: "Plan",
      empty: "No published listing matches that. Try another time or a shorter phrase.",
      dinner: "Restaurants with their own website are on the Food and drink page. Tables are not booked here.",
      buy: "Buy on the original site",
      open: "Open the listing",
      staging: "Partner search, no hold and no message sent.",
    };
  }
  return {
    title: "Skipuleggja kvöld",
    intro: "Spurðu um tónleika, leiksýningu eða bíó. Svarið notar aðeins birta viðburði og vísar þér á upprunalegu síðuna til að kaupa.",
    label: "Hvað viltu gera?",
    placeholder: "Til dæmis tónleikar í kvöld",
    submit: "Skipuleggja",
    empty: "Enginn birtur viðburður passar. Prófaðu annan tíma eða styttri setningu.",
    dinner: "Veitingastaðir með eigin vef eru á síðunni Matur og drykkur. Borð eru ekki bókuð hér.",
    buy: "Kaupa á upprunalegu síðunni",
    open: "Opna viðburðinn",
    staging: "Leit hjá bókunaraðila, engin frátekt og engin skilaboð send.",
  };
}
