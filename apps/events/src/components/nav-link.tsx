"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef } from "react";

/** Link that sets aria-current="page" when it matches the current route (style with aria-[current=page]:). */
export function NavLink({
  href,
  exact = false,
  ...props
}: Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & { href: string; exact?: boolean }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? "page" : undefined} {...props} />;
}
