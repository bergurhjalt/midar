import { MapPin } from "lucide-react";
import type { Lang } from "@/lib/locale";
import { ExternalLink } from "./external-link";
import { cn } from "./ui";
import { say } from "@/lib/say";

/** One place on the map: a compact bar with the address and an "Opna kort" link to OpenStreetMap. No map box, no script. */
export function MapBar({ lat, lng, address, lang, className }: { lat: number; lng: number; address?: string | null; lang: Lang; className?: string }) {
  const href = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
  return (
    <div className={cn("flex min-h-14 items-center justify-between gap-3 rounded-md border border-line bg-paper-2 px-4 py-1", className)}>
      <p className="flex min-w-0 items-center gap-2 text-sm text-ink-2">
        <MapPin aria-hidden className="size-4 shrink-0" />
        <span className="break-words">{address || (say(lang, "Á korti", "On the map"))}</span>
      </p>
      <ExternalLink href={href} lang={lang} className="inline-flex min-h-12 shrink-0 items-center text-sm font-semibold underline underline-offset-4">
        {say(lang, "Opna kort", "Open map")}
      </ExternalLink>
    </div>
  );
}
