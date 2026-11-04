import { CalendarDays, Heart, House, MapPin, Search } from "lucide-react";
import { localize, t, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { Link } from "./lang";
import { LanguageSwitch, NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";
import { Container } from "./ui";

const nav = (lang: Lang) => {
  const n = t(lang).nav;
  return [
    { href: "/", label: n.home, icon: House, exact: true },
    { href: "/vidburdir", label: n.events, icon: CalendarDays, exact: false },
    { href: "/stadir", label: n.venues, icon: MapPin, exact: false },
    { href: "/vistad", label: n.saved, icon: Heart, exact: false },
  ];
};

export function Logo({ lang }: { lang: Lang }) {
  return (
    <Link href="/" className="font-display text-2xl font-extrabold tracking-tight" aria-label={`${SITE_NAME}, ${t(lang).homeAria}`}>
      miðar<span className="text-accent">.</span>
    </Link>
  );
}

export function SearchForm({ lang, defaultValue, className }: { lang: Lang; defaultValue?: string; className?: string }) {
  const s = t(lang);
  return (
    <form action={localize("/vidburdir", lang)} role="search" className={className}>
      <label htmlFor="site-search" className="sr-only">
        {s.searchLabel}
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          id="site-search"
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder={s.searchPlaceholder}
          className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm placeholder:text-muted focus:border-fg focus:outline-none"
        />
      </div>
    </form>
  );
}

const switchClass = "rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg";

export function Header({ lang }: { lang: Lang }) {
  const s = t(lang);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
      <Container className="flex h-16 items-center gap-4">
        <Logo lang={lang} />
        <SearchForm lang={lang} className="hidden flex-1 md:block md:max-w-md" />
        <nav aria-label={s.mainMenu} className="ml-auto hidden items-center gap-1 md:flex">
          {nav(lang)
            .slice(1)
            .map((n) => (
              <NavLink
                key={n.href}
                href={n.href}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-muted hover:text-fg aria-[current=page]:text-fg aria-[current=page]:bg-surface-2"
              >
                {n.label}
              </NavLink>
            ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <LanguageSwitch label={s.switchLabel} text={s.switchTo} className={switchClass} />
          <ThemeToggle />
        </div>
      </Container>
      <Container className="pb-3 md:hidden">
        <SearchForm lang={lang} />
      </Container>
    </header>
  );
}

export function BottomNav({ lang }: { lang: Lang }) {
  return (
    <nav
      aria-label={t(lang).menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-4">
        {nav(lang).map(({ href, label, icon: Icon, exact }) => (
          <li key={href}>
            <NavLink
              href={href}
              exact={exact}
              className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-accent"
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer({ lang }: { lang: Lang }) {
  const s = t(lang);
  return (
    <footer className="mt-20 border-t border-border pb-24 pt-10 md:pb-10">
      <Container className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Logo lang={lang} />
          <p className="mt-2 max-w-xs text-sm text-muted">{s.tagline}.</p>
        </div>
        <nav aria-label={s.footerNav} className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
          <Link href="/vidburdir" className="hover:underline">{s.allEvents}</Link>
          <Link href="/flokkar" className="hover:underline">{s.nav.categories}</Link>
          <Link href="/stadir" className="hover:underline">{s.nav.venues}</Link>
          <Link href="/hatidir" className="hover:underline">{s.nav.festivals}</Link>
          <Link href="/vistad" className="hover:underline">{s.nav.saved}</Link>
          <Link href="/vidburdir?hvenaer=ikvold" className="hover:underline">{s.tonight}</Link>
          <Link href="/vidburdir?okeypis=1" className="hover:underline">{s.free}</Link>
          <Link href="/senda-inn" className="hover:underline">{s.nav.submit}</Link>
        </nav>
      </Container>
      <Container>
        <p className="mt-8 text-xs text-muted">{s.mapCredit}</p>
      </Container>
    </footer>
  );
}
