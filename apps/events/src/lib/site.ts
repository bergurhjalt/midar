import { resolveSiteUrl } from "./site-url";

export const SITE_NAME = "miðar";
export const SITE_TAGLINE = "Allir viðburðir á Íslandi á einum stað";
export const SITE_DESCRIPTION =
  "Tónleikar, uppistand, leikhús, íþróttir, sýningar, námskeið og allt hitt. Finndu hvað er að gerast í kvöld, um helgina og næstu vikur.";

/** The default title and description per language, for pages that set none (and the 404). */
export const SITE_DEFAULTS = {
  is: { title: `${SITE_NAME} · Allir viðburðir á Íslandi`, description: SITE_DESCRIPTION },
  en: {
    title: `${SITE_NAME} · Every event in Iceland`,
    description: "Concerts, comedy, theatre, sport, exhibitions, courses and everything else. Find out what is on tonight, this weekend and in the coming weeks.",
  },
  de: { title: `${SITE_NAME} · Alle Veranstaltungen in Island`, description: "Konzerte, Comedy, Theater, Sport, Ausstellungen, Kurse und alles andere. Was heute Abend, am Wochenende und in den nächsten Wochen läuft." },
  fr: { title: `${SITE_NAME} · Tous les événements en Islande`, description: "Concerts, humour, théâtre, sport, expositions, cours et tout le reste. Ce qui se passe ce soir, ce week-end et les semaines suivantes." },
  es: { title: `${SITE_NAME} · Todos los eventos de Islandia`, description: "Conciertos, monólogos, teatro, deporte, exposiciones, cursos y todo lo demás. Qué hay esta noche, este fin de semana y las próximas semanas." },
  it: { title: `${SITE_NAME} · Tutti gli eventi in Islanda`, description: "Concerti, cabaret, teatro, sport, mostre, corsi e tutto il resto. Cosa c'è stasera, nel fine settimana e nelle prossime settimane." },
  pl: { title: `${SITE_NAME} · Wszystkie wydarzenia na Islandii`, description: "Koncerty, stand-up, teatr, sport, wystawy, kursy i cała reszta. Co jest dziś wieczorem, w weekend i w najbliższych tygodniach." },
  zh: { title: `${SITE_NAME} · 冰岛的全部活动`, description: "音乐会、喜剧、戏剧、体育、展览、课程以及其他活动。今晚、本周末和接下来几周有什么安排。" },
  ja: { title: `${SITE_NAME} · アイスランドのイベント一覧`, description: "コンサート、コメディ、演劇、スポーツ、展覧会、講座など。今夜、今週末、この先の数週間の予定。" },
} as const;

/** Public origin. Never localhost on Vercel: see resolveSiteUrl(). */
export const SITE_URL = resolveSiteUrl();

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const DEVICE_COOKIE = "midar_device";
