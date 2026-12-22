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
export const categoryLabel = (c: CategoryDef, lang: Lang) => (lang === "en" ? c.nameEn : c.name);
/** The ink for a category slug, with a neutral fallback. */
export const inkFor = (slug: string | null | undefined): string => categoryDef(slug)?.ink ?? "var(--cat-default)";
export { textInk } from "./ink";
/** Text colour on a category ink, per theme (globals.css --on-cat): white on the deep light inks, near-black on the bright dark inks and on Uppistand yellow. */
export const onInkFor = (slug: string | null | undefined): string => (slug === "uppistand" ? "var(--on-cat-uppistand)" : "var(--on-cat)");
