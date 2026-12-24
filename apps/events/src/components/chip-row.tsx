import type { ReactNode } from "react";
import { ScrollFade } from "@/components/scroll-fade";
import { cn } from "@/components/ui";

/** One scrolling row of chips on a phone. From 820 px the chips wrap and the fade is off. */
export function ChipRow({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <ScrollFade
      label={label}
      className={cn("chip-scroll rail -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pe-10 min-[820px]:mx-0 min-[820px]:flex-wrap min-[820px]:overflow-visible min-[820px]:px-0 min-[820px]:pe-0", className)}
    >
      {children}
    </ScrollFade>
  );
}
