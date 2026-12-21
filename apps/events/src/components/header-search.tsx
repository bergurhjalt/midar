"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** One search on the home page: the header field is hidden there. */
export function HeaderSearch({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/" || path === "/en") return null;
  return children;
}
