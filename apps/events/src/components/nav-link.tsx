"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef } from "react";
import { localize, switchLanguage } from "@/lib/i18n";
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
  return <NextLink href={target} aria-current={active ? "page" : undefined} {...props} />;
}

/** "English" / "Íslenska": the same page in the other language. */
export function LanguageSwitch({ label, text, className }: { label: string; text: string; className?: string }) {
  const lang = useLang();
  const pathname = usePathname();
  const to = lang === "is" ? "en" : "is";
  return (
    <NextLink href={switchLanguage(pathname, to)} hrefLang={to} lang={to} aria-label={label} className={className}>
      {text}
    </NextLink>
  );
}
