"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { HTML_LANG, LANG_NAME, LANGS, localize, switchLanguage, type Lang } from "@/lib/locale";
import { useLang } from "./lang";

/** Link that sets aria-current="page" when it matches the current route (style with aria-[current=page]:). */
export function NavLink({
  href,
  exact = false,
  ...props
}: Omit<ComponentPropsWithoutRef<typeof NextLink>, "href"> & { href: string; exact?: boolean }) {
  const lang = useLang();
  const target = localize(href, lang);
  const pathname = usePathname();
  const active = exact ? pathname === target : pathname === target || pathname.startsWith(`${target}/`);
  return <NextLink href={target} prefetch={false} aria-current={active ? "page" : undefined} {...props} />;
}

/**
 * Language menu. Each language is named in its own language. The current page and query stay.
 * Targets are 48 px. Escape closes the menu and returns focus to the button.
 */
export function LanguageSwitch({ label, text, className }: { label: string; text: string; className?: string }) {
  const lang = useLang();
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query exists only in the browser; the server render has none
    setSearch(window.location.search);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" className={className} aria-label={label} aria-expanded={open} aria-controls={menuId} aria-haspopup="true" onClick={() => setOpen((value) => !value)}>
        {text}
      </button>
      {open ? (
        <ul id={menuId} className="absolute right-0 z-50 mt-1 grid w-[min(22rem,calc(100vw-1.5rem))] grid-cols-2 gap-2 border border-line bg-paper p-2 shadow-sm max-[819px]:fixed max-[819px]:left-4 max-[819px]:right-4 max-[819px]:w-auto">
          {LANGS.map((code: Lang) => (
            <li key={code}>
              <NextLink
                href={switchLanguage(pathname, code, search)}
                hrefLang={HTML_LANG[code]}
                lang={HTML_LANG[code]}
                aria-current={code === lang ? "true" : undefined}
                className="flex h-12 items-center px-3 text-sm font-semibold text-ink hover:bg-paper-3"
                onClick={() => setOpen(false)}
              >
                {LANG_NAME[code]}
              </NextLink>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
