"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentPropsWithoutRef } from "react";
import { localize, switchLanguage } from "@/lib/locale";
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
 * "English" / "Íslenska": the same page in the other language, with the same query (a search stays a search).
 * The query is read after hydration from window.location: useSearchParams would make the static header client-only.
 */
export function LanguageSwitch({ label, text, className }: { label: string; text: string; className?: string }) {
  const lang = useLang();
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query exists only in the browser; the server render has none
    setSearch(window.location.search);
  }, [pathname]);
  const to = lang === "is" ? "en" : "is";
  return (
    <NextLink href={switchLanguage(pathname, to, search)} hrefLang={to} lang={to} aria-label={label} className={className}>
      {text}
    </NextLink>
  );
}
