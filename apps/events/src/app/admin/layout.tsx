import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { NavLink } from "@/components/nav-link";
import { ThemeToggle, themeScript } from "@/components/theme-toggle";
import { Container } from "@/components/ui";
import { fontClassName } from "@/lib/fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Stjórnborð", template: "%s · Stjórnborð · miðar" },
  robots: { index: false, follow: false },
};

// Everything here reads the database at request time, behind basic auth.
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Yfirlit", exact: true },
  { href: "/admin/vidburdir", label: "Viðburðir" },
  { href: "/admin/stadir", label: "Staðir" },
  { href: "/admin/skipuleggjendur", label: "Skipuleggjendur" },
  { href: "/admin/innlestur", label: "Innlestur" },
  { href: "/admin/yfirferd", label: "Yfirferð" },
  { href: "/admin/flokkun", label: "Flokkun" },
  { href: "/admin/innsent", label: "Innsent" },
  { href: "/admin/hatidir", label: "Hátíðir" },
  { href: "/admin/postur", label: "Póstur" },
  { href: "/admin/notkun", label: "Notkun" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="is" dir="ltr" className={fontClassName} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <div className="min-h-dvh">
          <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
            <Container className="flex h-14 items-center gap-4">
              <Link href="/admin" className="font-display text-xl font-extrabold tracking-tight">
                miðar<span className="text-accent">.</span> <span className="text-sm font-medium text-muted">stjórnborð</span>
              </Link>
              <nav aria-label="Stjórnborð" className="rail -mx-2 flex gap-1 overflow-x-auto px-2 text-sm">
                {NAV.map((n) => (
                  <NavLink
                    key={n.href}
                    href={n.href}
                    exact={n.exact}
                    className="shrink-0 rounded-full px-3 py-1.5 font-medium text-muted hover:text-fg aria-[current=page]:bg-surface-2 aria-[current=page]:text-fg"
                  >
                    {n.label}
                  </NavLink>
                ))}
              </nav>
              <div className="ml-auto flex items-center gap-1">
                <Link href="/" className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm text-muted hover:text-fg sm:inline-flex">
                  Á vefinn <ExternalLink aria-hidden className="size-3.5" />
                </Link>
                <ThemeToggle />
              </div>
            </Container>
          </header>
          <main>
            <Container className="py-8">{children}</Container>
          </main>
        </div>
      </body>
    </html>
  );
}
