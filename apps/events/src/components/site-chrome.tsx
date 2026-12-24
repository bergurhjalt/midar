import { CalendarDays, Heart, House, MapPin, Search } from "lucide-react";
import { localize, t, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { CategoryBar } from "./category-bar";
import { Link } from "./lang";
import { LanguageSwitch, NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";
import { Container } from "./ui";
import { say } from "@/lib/say";

const nav = (lang: Lang) => {
  const n = t(lang).nav;
  return [
    { href: "/", label: n.home, icon: House, exact: true },
    { href: "/vidburdir", label: n.events, icon: CalendarDays, exact: false },
    // Five items fit at 390 px: 78 px each, above the 48 px minimum, labels on one line. English says "Venues", as in the header.
    { href: "/stadir", label: n.venues, icon: MapPin, exact: false },
    { href: "/leit", label: n.search, icon: Search, exact: false },
    { href: "/vistad", label: n.saved, icon: Heart, exact: false },
  ];
};

export function Logo({ lang, className = "text-2xl" }: { lang: Lang; className?: string }) {
  return (
    <Link href="/" className={`plakat inline-flex h-12 shrink-0 items-center normal-case tracking-tight ${className}`} aria-label={`${SITE_NAME}, ${t(lang).homeAria}`}>
      miðar<span className="text-red">.</span>
    </Link>
  );
}

export function SearchForm({ lang, defaultValue, className, autoFocus, action = "/vidburdir", placeholder, id = "site-search", inputClassName }: { lang: Lang; defaultValue?: string; className?: string; autoFocus?: boolean; action?: string; placeholder?: string; id?: string; inputClassName?: string }) {
  const s = t(lang);
  return (
    <form action={localize(action, lang)} role="search" className={className}>
      <label htmlFor={id} className="sr-only">
        {s.searchLabel}
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={defaultValue}
          autoFocus={autoFocus}
          placeholder={placeholder ?? s.searchPlaceholder}
          className={cnSearch(inputClassName)}
        />
      </div>
    </form>
  );
}

function cnSearch(extra?: string) {
  return ["h-12 w-full rounded-md border border-line-strong bg-paper-2 pl-9 pr-3 text-sm placeholder:text-ink-3 focus:border-ink focus:outline-none", extra].filter(Boolean).join(" ");
}

export function Header({ lang }: { lang: Lang }) {
  const s = t(lang);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <Container className="flex h-14 items-center gap-4">
        <Logo lang={lang} />
        {/* The home has its own search, so this one hides there by CSS (body:has([data-home]) in globals.css).
            Decided on the server markup, not by usePathname, so the header hydrates the same on every page. */}
        <SearchForm lang={lang} id="header-search" className="header-search hidden flex-1 md:block md:max-w-sm" />
        <nav aria-label={s.mainMenu} className="ml-auto hidden items-center gap-1 md:flex">
          <NavLink href="/vidburdir" className="inline-flex h-12 items-center rounded-sm px-3 text-sm font-semibold text-ink-2 hover:text-ink aria-[current=page]:bg-paper-3 aria-[current=page]:text-ink">
            {s.nav.events}
          </NavLink>
          <NavLink href="/stadir" className="inline-flex h-12 items-center rounded-sm px-3 text-sm font-semibold text-ink-2 hover:text-ink aria-[current=page]:bg-paper-3 aria-[current=page]:text-ink">
            {s.nav.venues}
          </NavLink>
          <NavLink href="/vistad" className="inline-flex h-12 items-center rounded-sm px-3 text-sm font-semibold text-ink-2 hover:text-ink aria-[current=page]:bg-paper-3 aria-[current=page]:text-ink">
            {s.nav.saved}
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <LanguageSwitch label={s.switchLabel} text={s.switchTo} className="inline-flex h-12 items-center rounded-sm px-2.5 text-sm font-semibold text-ink-2 hover:bg-paper-3 hover:text-ink" />
          <ThemeToggle />
        </div>
      </Container>
      <CategoryBar lang={lang} />
    </header>
  );
}

export function BottomNav({ lang }: { lang: Lang }) {
  return (
    <nav
      aria-label={t(lang).menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {nav(lang).map(({ href, label, icon: Icon, exact }) => (
          <li key={href}>
            <NavLink
              href={href}
              exact={exact}
              className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-ink-2 aria-[current=page]:text-red-text"
            >
              <Icon aria-hidden className="size-5" strokeWidth={1.75} />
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
    <footer className="mt-12 border-t border-line pb-24 pt-10 md:pb-10">
      <Container className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Logo lang={lang} className="text-3xl" />
          <p className="eyebrow mt-2 max-w-xs text-ink-2">{s.tagline}.</p>
        </div>
        <nav aria-label={s.footerNav} className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
          <Link href="/vidburdir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.allEvents}</Link>
          <Link href="/bio" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.cinema}</Link>
          <Link href="/ithrottir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.sports}</Link>
          <Link href="/leikhus" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.theatre}</Link>
          <Link href="/stadir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.venues}</Link>
          <Link href="/hatidir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.festivals}</Link>
          <Link href="/vistad" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.saved}</Link>
          <Link href="/senda-inn" prefetch={false} className="inline-flex h-12 items-center hover:underline">{s.nav.submit}</Link>
          <Link href="/hugmyndir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{say(lang, "Hugmyndir fyrir kvöldið", "Ideas for tonight")}</Link>
          <Link href="/gisting" prefetch={false} className="inline-flex h-12 items-center hover:underline">{say(lang, "Gisting", "Stays")}</Link>
          <Link href="/salir" prefetch={false} className="inline-flex h-12 items-center hover:underline">{say(lang, "Salir", "Halls")}</Link>
          <Link href="/gjafabref" prefetch={false} className="inline-flex h-12 items-center hover:underline">{say(lang, "Gjafabréf", "Gift cards")}</Link>
          <Link href="/personuvernd" prefetch={false} className="inline-flex h-12 items-center hover:underline">{say(lang, "Persónuvernd", "Privacy")}</Link>
        </nav>
      </Container>
      <Container>
        <p className="mt-8 text-xs text-ink-3">{s.mapCredit}</p>
      </Container>
    </footer>
  );
}
