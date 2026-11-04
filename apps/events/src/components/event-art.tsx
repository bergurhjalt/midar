import {
  BookOpen,
  CalendarDays,
  Church,
  Disc3,
  Drama,
  Film,
  Laugh,
  MapPin,
  Music,
  Palette,
  PartyPopper,
  Smile,
  Trophy,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { cn } from "./ui";

/**
 * Designed stand-in for events and places without a photo. One colour pair and one icon per
 * category, drawn with gradients and an oversized outline icon, so a card without an image
 * still reads as deliberate. Pure CSS and SVG, no image request, works in both themes.
 */
type Art = { from: string; to: string; ink: string; icon: LucideIcon; label: string };

const ART: Record<string, Art> = {
  tonlist: { from: "#ff6a4a", to: "#7a1d12", ink: "#ffe3da", icon: Music, label: "Tónlist" },
  leikhus: { from: "#9b4dca", to: "#2c1240", ink: "#f1e2fb", icon: Drama, label: "Leikhús" },
  uppistand: { from: "#f5b82e", to: "#8a4a07", ink: "#fff3d1", icon: Laugh, label: "Uppistand" },
  ithrottir: { from: "#2fb36d", to: "#0d3d24", ink: "#dcf7e8", icon: Trophy, label: "Íþróttir" },
  fjolskyldan: { from: "#3fa7f0", to: "#123d63", ink: "#e0f1fd", icon: Smile, label: "Fyrir börn" },
  syningar: { from: "#1fb5a5", to: "#0b3f3a", ink: "#d8f6f2", icon: Palette, label: "Sýningar" },
  namskeid: { from: "#5b6cf0", to: "#1a1f5c", ink: "#e2e5fd", icon: BookOpen, label: "Námskeið" },
  "matur-og-drykkur": { from: "#e8833a", to: "#5a2a0c", ink: "#fde9da", icon: UtensilsCrossed, label: "Matur og drykkur" },
  naeturlif: { from: "#e0409b", to: "#3a0d2b", ink: "#fbe0ef", icon: Disc3, label: "Næturlíf" },
  hatidir: { from: "#ff5577", to: "#5c1430", ink: "#ffe0e7", icon: PartyPopper, label: "Hátíðir" },
  truarlegt: { from: "#c9a64a", to: "#2a2340", ink: "#f6efd9", icon: Church, label: "Trúarlegt" },
  kvikmyndir: { from: "#d64545", to: "#1c1426", ink: "#fbe1e1", icon: Film, label: "Bíó" },
};
const DEFAULT_ART: Art = { from: "#5a5148", to: "#15120e", ink: "#f4f0e9", icon: CalendarDays, label: "Viðburður" };
const PLACE_ART: Art = { from: "#4f6b7a", to: "#141c22", ink: "#e3edf2", icon: MapPin, label: "Staður" };

export function artFor(category: string | null | undefined): Art {
  return (category && ART[category]) || DEFAULT_ART;
}

/**
 * The category label is drawn with a CSS pseudo-element (`content: attr(data-label)`) so it is
 * decoration only: it never enters the page text, search snippets or a screen reader's reading,
 * which is what made tiles read "Trúarlegt Trúarlegt" and "Staður Bókasafn Kópavogs". Tiles,
 * whose own caption already names the category or place, pass `label={false}`.
 */
export function EventArt({
  category,
  kind = "event",
  size = "card",
  label = true,
  labelText,
  className,
}: {
  category?: string | null;
  kind?: "event" | "place";
  size?: "card" | "hero";
  /** Show the small category label in the corner. */
  label?: boolean;
  /** Overrides the built-in (Icelandic) label, e.g. for English pages. */
  labelText?: string;
  className?: string;
}) {
  const art = kind === "place" ? PLACE_ART : artFor(category);
  const Icon = art.icon;
  return (
    <div
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{
        backgroundColor: art.to,
        backgroundImage: `radial-gradient(120% 90% at 0% 0%, ${art.from} 0%, transparent 60%), radial-gradient(90% 80% at 100% 100%, ${art.from}55 0%, transparent 55%), repeating-linear-gradient(135deg, ${art.ink}0d 0 2px, transparent 2px 14px)`,
        color: art.ink,
      }}
    >
      <Icon strokeWidth={1.1} className={cn("absolute opacity-25", size === "hero" ? "-bottom-16 -right-10 size-[22rem]" : "-bottom-6 -right-6 size-40")} />
      {label ? (
        <div className={cn("absolute left-0 top-0 flex items-center gap-2 font-semibold", size === "hero" ? "p-6 text-base" : "p-3 pt-12 text-xs")}>
          <Icon strokeWidth={2} className={size === "hero" ? "size-6" : "size-4"} />
          <span data-label={labelText ?? art.label} className="uppercase tracking-wider opacity-90 before:content-[attr(data-label)]" />
        </div>
      ) : null}
    </div>
  );
}
