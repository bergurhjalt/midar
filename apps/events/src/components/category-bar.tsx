"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ALL_CATEGORY, CATEGORIES, categoryLabel } from "@/lib/categories";
import { localize, type Lang } from "@/lib/locale";
import { useStrings } from "./lang";
import { toIcelandicPath } from "@/lib/en-path";
import { cn } from "./ui";
import { textInk } from "@/lib/ink";

/**
 * The top category bar. On a narrow screen it scrolls, with a fade only while more items remain.
 * At 1440 px a More button holds any item that does not fit, so no label is cut off.
 */
export function CategoryBar({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const strings = useStrings();
  const bareRaw = pathname === "/en" ? "/" : pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
  const bare = lang === "en" ? toIcelandicPath(bareRaw) : bareRaw;
  const items = [ALL_CATEGORY, ...CATEGORIES.filter((c) => c.inBar)];
  const listRef = useRef<HTMLUListElement>(null);
  const widths = useRef<number[]>([]);
  const [hidden, setHidden] = useState(0);
  const [open, setOpen] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => {
      const wide = window.matchMedia("(min-width: 1440px)").matches;
      if (!wide) {
        widths.current = [];
        setHidden(0);
        setEdges({
          left: el.scrollLeft > 2,
          right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
        });
        return;
      }
      const kids = [...el.querySelectorAll(":scope > li[data-cat]")] as HTMLElement[];
      if (kids.length === items.length) widths.current = kids.map((kid) => kid.offsetWidth);
      const measured = widths.current;
      if (measured.length !== items.length) return;
      const moreWidth = Math.ceil(el.querySelector("button")?.getBoundingClientRect().width ?? 0);
      const limit = el.clientWidth - Math.max(128, moreWidth + 16);
      let used = 0;
      let fit = 0;
      for (const width of measured) {
        if (used + width > limit) break;
        used += width;
        fit += 1;
      }
      setHidden(Math.max(0, items.length - fit));
      setEdges({ left: false, right: false });
    };
    update();
    void document.fonts.ready.then(update);
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [lang, items.length, hidden]);

  const visible = hidden > 0 ? items.slice(0, items.length - hidden) : items;
  const more = hidden > 0 ? items.slice(items.length - hidden) : [];

  return (
    <nav aria-label={strings.categoryBar} className="relative border-t border-line">
      <div className="relative mx-auto w-full max-w-[1200px]">
        <ul ref={listRef} className="rail flex gap-2 overflow-x-auto px-4 pe-10 pt-1 sm:px-6 sm:pe-12 lg:px-8">
          {visible.map((c) => {
            const active = c.path === "/" ? bare === "/" : bare === c.path || bare.startsWith(`${c.path}/`);
            const Icon = c.icon;
            return (
              <li key={c.slug || "all"} data-cat="" className="shrink-0 snap-start">
                <NextLink
                  href={localize(c.path, lang)}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-12 min-h-12 min-w-12 items-center gap-1.5 whitespace-nowrap px-2.5 text-[13px] font-semibold text-ink-2 transition-colors duration-150 hover:text-ink",
                    active && "text-ink",
                  )}
                  onFocus={(event) => event.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" })}
                  style={active ? { color: c.slug ? textInk(c.ink) : undefined } : undefined}
                >
                  <Icon aria-hidden className="size-4" strokeWidth={2} />
                  <span className="whitespace-nowrap">{categoryLabel(c, lang)}</span>
                  <span aria-hidden className={cn("absolute inset-x-2 bottom-0 h-[3px] rounded-t-full transition-opacity duration-150", active ? "opacity-100" : "opacity-0")} style={{ background: c.slug ? c.ink : "var(--ink)" }} />
                </NextLink>
              </li>
            );
          })}
          {more.length ? (
            <li className="relative shrink-0">
              <button type="button" className="flex h-12 min-w-12 shrink-0 items-center whitespace-nowrap px-2.5 text-[13px] font-semibold" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
                {lang === "en" ? "More" : "Meira"}
              </button>
              {open ? (
                <ul className="absolute right-0 z-40 mt-1 min-w-48 border border-line bg-paper p-2 shadow-sm">
                  {more.map((c) => (
                    <li key={c.slug || "all"}>
                      <NextLink href={localize(c.path, lang)} prefetch={false} className="flex h-12 items-center px-3 text-sm font-semibold" onClick={() => setOpen(false)}>
                        {categoryLabel(c, lang)}
                      </NextLink>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ) : null}
        </ul>
        {edges.left ? <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-paper via-paper/80 to-transparent" /> : null}
        {edges.right ? <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-paper via-paper/80 to-transparent" /> : null}
      </div>
    </nav>
  );
}
