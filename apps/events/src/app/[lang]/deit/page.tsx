import type { Metadata } from "next";
import { BookingButton } from "@/components/booking-button";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { dateQueryString, parseDateQuery, type DateQuery } from "@/lib/date-plan";
import { toLang, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { loadEveningPlans } from "@/server/date-plan";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Date ideas" : "Deit og hugmyndir",
    description: lang === "en" ? "Evening plans from published restaurants and events." : "Kvöldáætlanir úr birtum veitingastöðum og viðburðum.",
    alternates: alternates("/deit", lang),
  };
}

function chip(href: string, label: string, active: boolean) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${active ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2"}`}
    >
      {label}
    </Link>
  );
}

function hrefFor(query: DateQuery, patch: Partial<DateQuery>): string {
  return `/deit?${dateQueryString({ ...query, ...patch })}`;
}

export default async function DatePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const query = parseDateQuery(await searchParams);
  const plans = await loadEveningPlans(query);
  return (
    <Container>
      <PageTitle sub={en ? "Plans use published listings only. No table is held here." : "Áætlanir nota aðeins birtar upplýsingar. Borð er ekki tekið frá hér."}>
        {en ? "Date ideas" : "Deit og hugmyndir"}
      </PageTitle>

      <div className="mt-6 flex flex-wrap gap-2">
        {chip(hrefFor(query, { when: "ikvold", day: null }), en ? "Tonight" : "Í kvöld", query.when === "ikvold")}
        {chip(hrefFor(query, { when: "helgin", day: null }), en ? "This weekend" : "Um helgina", query.when === "helgin")}
      </div>
      <form className="mt-3 flex flex-wrap items-end gap-2" action={en ? "/en/date" : "/deit"} method="get">
        <input type="hidden" name="hvenaer" value="dagur" />
        <input type="hidden" name="vibe" value={query.vibe} />
        {query.area ? <input type="hidden" name="svaedi" value={query.area} /> : null}
        <label className="text-sm font-semibold" htmlFor="dagur">
          {en ? "Date" : "Dagsetning"}
        </label>
        <input id="dagur" name="dagur" type="date" defaultValue={query.day ?? ""} className="h-12 rounded-sm border border-line bg-paper px-3" />
        <button className="h-12 rounded-sm bg-ink px-4 font-semibold text-paper" type="submit">
          {en ? "Use date" : "Nota dag"}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ["romantiskt", en ? "Romantic" : "Rómantískt"],
            ["virkt", en ? "Active" : "Virkt"],
            ["menning", en ? "Culture" : "Menning"],
            ["matur", en ? "Food" : "Matur"],
            ["notalegt", en ? "Easy" : "Notalegt"],
          ] as const
        ).map(([vibe, label]) => chip(hrefFor(query, { vibe, idea: null }), label, query.vibe === vibe && !query.idea))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {chip(hrefFor(query, { budget: "skiptir-ekki" }), en ? "Any price info" : "Verð skiptir ekki máli", query.budget === "skiptir-ekki")}
        {chip(hrefFor(query, { budget: "med-verdi" }), en ? "Price stated" : "Verð skráð", query.budget === "med-verdi")}
        {chip(hrefFor(query, { budget: "an-verd" }), en ? "No price stated" : "Verð ekki skráð", query.budget === "an-verd")}
      </div>
      <form className="mt-3 flex flex-wrap gap-2" action={en ? "/en/date" : "/deit"} method="get">
        <input type="hidden" name="hvenaer" value={query.when} />
        <input type="hidden" name="vibe" value={query.vibe} />
        <label className="sr-only" htmlFor="svaedi">
          {en ? "Area" : "Svæði"}
        </label>
        <input id="svaedi" name="svaedi" defaultValue={query.area ?? ""} placeholder={en ? "Town" : "Staður"} className="h-12 rounded-sm border border-line bg-paper px-3" />
        <button className="h-12 rounded-sm border border-line-strong px-4 font-semibold" type="submit">
          {en ? "Use area" : "Nota svæði"}
        </button>
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        {chip("/deit?hugmynd=rigning&hvenaer=ikvold", en ? "Date in the rain" : "Deit í rigningu", query.idea === "rigning")}
        {chip("/deit?hugmynd=fyrsta&hvenaer=ikvold", en ? "First date" : "Fyrsta deit", query.idea === "fyrsta")}
      </div>

      {plans.length === 0 ? (
        <p className="mt-8">{en ? "No published restaurant and event pair matches that. Try another time or town." : "Ekkert birt par af stað og viðburði passar. Prófaðu annan tíma eða stað."}</p>
      ) : (
        <ol className="mt-8 grid gap-4">
          {plans.map((plan, index) => (
            <li key={plan.id} className="border border-line p-4">
              <p className="font-semibold">
                {en ? "Plan" : "Áætlun"} {index + 1}
              </p>
              <ol className="mt-3 grid gap-3">
                {plan.steps.map((step) => (
                  <li key={step.kind + step.title}>
                    <p className="font-semibold">{step.title}</p>
                    <p className="text-sm text-ink-2">
                      {[step.when ? new Date(step.when).toISOString().slice(11, 16) : null, step.place, step.distanceKm != null ? `${step.distanceKm.toFixed(1)} km` : null].filter(Boolean).join(" · ")}
                    </p>
                    {step.action ? <BookingButton action={step.action} lang={lang} className="mt-2" /> : null}
                    <div>
                      <a className="inline-flex h-12 items-center font-semibold underline" href={step.href} rel={step.external ? "noopener noreferrer" : undefined}>
                        {step.kind === "event" ? (en ? "See the event" : "Sjá viðburðinn") : en ? "See the restaurant" : "Sjá staðinn"}
                      </a>
                    </div>
                  </li>
                ))}
              </ol>
              <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={hrefFor(query, { swap: query.swap + 1 })}>
                {en ? "Swap a step" : "Skipta um skref"}
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-6 text-sm text-ink-2">{en ? "This page address keeps the plan, so it can be shared." : "Slóð síðunnar geymir áætlunina, svo hægt er að deila henni."}</p>
    </Container>
  );
}

export function datePath(lang: Lang): string {
  return lang === "en" ? "/en/date" : "/deit";
}
