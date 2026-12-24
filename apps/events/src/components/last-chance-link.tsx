"use client";

import type { ReactNode } from "react";
import { UsageLink } from "@/components/usage-beacon";
import { localize } from "@/lib/locale";
import { useLang } from "@/components/lang";

export function LastChanceLink({ href, slug, className, children }: { href: string; slug: string; className?: string; children: ReactNode }) {
  const lang = useLang();
  return (
    <UsageLink kind="last_chance_click" subject={slug} href={localize(href, lang)} className={className}>
      {children}
    </UsageLink>
  );
}
