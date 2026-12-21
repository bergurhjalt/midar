"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { ALL_CATEGORY, CATEGORIES, categoryLabel } from "@/lib/categories";
import { localize, t, type Lang } from "@/lib/i18n";
import { cn } from "./ui";

/**
 * The top category bar (DESIGN.md §5): icon and label per category, always visible under the
 * header, horizontally scrollable on small screens with edge fades. Every item is a page.
 */
export function CategoryBar({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const bare = pathname === "/en" ? "/" : pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
  const items = [ALL_CATEGORY, ...CATEGORIES.filter((c) => c.inBar)];
  return (
    <nav aria-label={t(lang).categoryBar} className="border-t border-line">
      <div className="fade-x mx-auto w-full max-w-[1200px]">
        <ul className="rail fade-x flex gap-0.5 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {items.map((c) => {
            const active = c.path === "/" ? bare === "/" : bare === c.path || bare.startsWith(`${c.path}/`);
            const Icon = c.icon;
            return (
              <li key={c.slug || "all"} className="shrink-0">
                <NextLink
                  href={localize(c.path, lang)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-12 items-center gap-1.5 px-2.5 text-[13px] font-semibold text-ink-2 transition-colors duration-150 hover:text-ink",
                    active && "text-ink",
                  )}
                  style={active ? { color: c.slug ? c.ink : undefined } : undefined}
                >
                  <Icon aria-hidden className="size-4" strokeWidth={2} />
                  <span className="whitespace-nowrap">{categoryLabel(c, lang)}</span>
                  <span aria-hidden className={cn("absolute inset-x-2 bottom-0 h-[3px] rounded-t-full transition-opacity duration-150", active ? "opacity-100" : "opacity-0")} style={{ background: c.slug ? c.ink : "var(--ink)" }} />
                </NextLink>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
