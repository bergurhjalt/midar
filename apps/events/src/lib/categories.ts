import {
  BookOpen,
  Church,
  Disc3,
  Drama,
  Film,
  Laugh,
  LayoutGrid,
  Music,
  Palette,
  PartyPopper,
  Smile,
  Trophy,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Lang } from "./i18n";

/**
 * The category system (DESIGN.md §2 and §5). Each category has an ink (a CSS variable set in
 * globals.css for both themes), an icon and its own page. The bar lists them in this order.
 */
export type CategoryDef = {
  slug: string;
  name: string;
  nameEn: string;
  /** The vertical page for this category. */
  path: string;
  icon: LucideIcon;
  /** CSS variable holding the ink. */
  ink: string;
  /** Text colour on the ink: white for most, ink for the light yellows. */
  onInk: "light" | "dark";
  /** Shown in the top category bar. */
  inBar: boolean;
};

export const CATEGORIES: CategoryDef[] = [
  { slug: "tonlist", name: "Tónlist", nameEn: "Music", path: "/tonlist", icon: Music, ink: "var(--cat-tonlist)", onInk: "light", inBar: true },
  { slug: "leikhus", name: "Leikhús", nameEn: "Theatre", path: "/leikhus", icon: Drama, ink: "var(--cat-leikhus)", onInk: "light", inBar: true },
  { slug: "kvikmyndir", name: "Bíó", nameEn: "Film", path: "/bio", icon: Film, ink: "var(--cat-kvikmyndir)", onInk: "light", inBar: true },
  { slug: "ithrottir", name: "Íþróttir", nameEn: "Sports", path: "/ithrottir", icon: Trophy, ink: "var(--cat-ithrottir)", onInk: "light", inBar: true },
  { slug: "uppistand", name: "Uppistand", nameEn: "Comedy", path: "/uppistand", icon: Laugh, ink: "var(--cat-uppistand)", onInk: "dark", inBar: true },
  { slug: "fjolskyldan", name: "Fyrir börn", nameEn: "For kids", path: "/fyrir-born", icon: Smile, ink: "var(--cat-fjolskyldan)", onInk: "light", inBar: true },
  { slug: "syningar", name: "Sýningar", nameEn: "Exhibitions", path: "/syningar", icon: Palette, ink: "var(--cat-syningar)", onInk: "light", inBar: true },
  { slug: "naeturlif", name: "Næturlíf", nameEn: "Nightlife", path: "/naeturlif", icon: Disc3, ink: "var(--cat-naeturlif)", onInk: "light", inBar: true },
  { slug: "matur-og-drykkur", name: "Matur og drykkur", nameEn: "Food and drink", path: "/matur-og-drykkur", icon: UtensilsCrossed, ink: "var(--cat-matur-og-drykkur)", onInk: "light", inBar: true },
  { slug: "namskeid", name: "Námskeið", nameEn: "Courses and talks", path: "/namskeid", icon: BookOpen, ink: "var(--cat-namskeid)", onInk: "light", inBar: true },
  { slug: "hatidir", name: "Hátíðir", nameEn: "Festivals", path: "/hatidir", icon: PartyPopper, ink: "var(--cat-hatidir)", onInk: "light", inBar: true },
  { slug: "truarlegt", name: "Trúarlegt", nameEn: "Church services", path: "/truarlegt", icon: Church, ink: "var(--cat-truarlegt)", onInk: "dark", inBar: false },
];

export const ALL_CATEGORY: CategoryDef = { slug: "", name: "Allt", nameEn: "All", path: "/", icon: LayoutGrid, ink: "var(--ink)", onInk: "light", inBar: true };

const BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));
const BY_PATH = new Map(CATEGORIES.map((c) => [c.path, c]));

export const categoryDef = (slug: string | null | undefined): CategoryDef | undefined => (slug ? BY_SLUG.get(slug) : undefined);
export const categoryByPath = (path: string): CategoryDef | undefined => BY_PATH.get(path);
const CATEGORY_NAME: Record<string, Partial<Record<Lang, string>>> = {
  tonlist: { de: "Musik", fr: "Musique", es: "Música", it: "Musica", pl: "Muzyka", zh: "音乐", ja: "音楽" },
  leikhus: { de: "Theater", fr: "Théâtre", es: "Teatro", it: "Teatro", pl: "Teatr", zh: "戏剧", ja: "演劇" },
  kvikmyndir: { de: "Kino", fr: "Cinéma", es: "Cine", it: "Cinema", pl: "Kino", zh: "电影", ja: "映画" },
  ithrottir: { de: "Sport", fr: "Sport", es: "Deportes", it: "Sport", pl: "Sport", zh: "体育", ja: "スポーツ" },
  uppistand: { de: "Comedy", fr: "Humour", es: "Monólogos", it: "Cabaret", pl: "Stand-up", zh: "喜剧", ja: "コメディ" },
  fjolskyldan: { de: "Für Kinder", fr: "Pour les enfants", es: "Para niños", it: "Per bambini", pl: "Dla dzieci", zh: "儿童", ja: "子ども向け" },
  syningar: { de: "Ausstellungen", fr: "Expositions", es: "Exposiciones", it: "Mostre", pl: "Wystawy", zh: "展览", ja: "展覧会" },
  naeturlif: { de: "Nachtleben", fr: "Vie nocturne", es: "Vida nocturna", it: "Vita notturna", pl: "Życie nocne", zh: "夜生活", ja: "ナイトライフ" },
  "matur-og-drykkur": { de: "Essen und Trinken", fr: "Manger et boire", es: "Comer y beber", it: "Cibo e bevande", pl: "Jedzenie i picie", zh: "餐饮", ja: "食事と飲み物" },
  namskeid: { de: "Kurse und Vorträge", fr: "Cours et conférences", es: "Cursos y charlas", it: "Corsi e incontri", pl: "Kursy i wykłady", zh: "课程与讲座", ja: "講座と講演" },
  hatidir: { de: "Festivals", fr: "Festivals", es: "Festivales", it: "Festival", pl: "Festiwale", zh: "节日", ja: "フェスティバル" },
  truarlegt: { de: "Gottesdienste", fr: "Offices", es: "Servicios religiosos", it: "Funzioni religiose", pl: "Nabożeństwa", zh: "宗教活动", ja: "礼拝" },
};

export const categoryLabel = (c: CategoryDef, lang: Lang) => {
  if (lang === "is") return c.name;
  if (lang === "en") return c.nameEn;
  if (!c.slug) return { de: "Alle", fr: "Tout", es: "Todo", it: "Tutto", pl: "Wszystko", zh: "全部", ja: "すべて" }[lang];
  return CATEGORY_NAME[c.slug]?.[lang] ?? c.nameEn;
};
/** The ink for a category slug, with a neutral fallback. */
export const inkFor = (slug: string | null | undefined): string => categoryDef(slug)?.ink ?? "var(--cat-default)";
export { textInk } from "./ink";
/** Text colour on a category ink, per theme (globals.css --on-cat): white on the deep light inks, near-black on the bright dark inks and on Uppistand yellow. */
export const onInkFor = (slug: string | null | undefined): string => (slug === "uppistand" ? "var(--on-cat-uppistand)" : "var(--on-cat)");
