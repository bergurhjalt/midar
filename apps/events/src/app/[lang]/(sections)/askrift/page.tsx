import type { Metadata } from "next";
import { Link } from "@/components/lang";
import { Container, EmptyState, PageTitle, buttonClass } from "@/components/ui";
import { t, toLang } from "@/lib/i18n";
import { openGraph } from "@/lib/seo";
import { digestSettingsAction, unfollowAction, unsubscribeAllAction } from "@/server/email/actions";
import { getSubscriptions } from "@/server/email/subscriptions";
import { verifyToken } from "@/server/email/tokens";
import { forLang, say } from "@/lib/say";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string; stadfest?: string; vistad?: string; afskrad?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  return {
    title: say(lang, "Áskrift að pósti frá miðar: þínar stillingar", "Newsletter settings for email from miðar: your list"),
    description: en
      ? "Manage your emails from miðar: the weekend email on Thursdays and the venues, categories and organizers you follow. Unsubscribe with one click."
      : "Stjórnaðu póstinum frá miðar: Helginni á fimmtudögum og stöðum, flokkum og skipuleggjendum sem þú fylgist með. Afskráning með einum smelli.",
    openGraph: openGraph({ path: "/askrift", lang }),
    robots: { index: false, follow: false },
  };
}

const COPY = {
  is: {
    title: "Áskriftin þín",
    confirmed: "Takk, þetta er staðfest.",
    saved: "Stillingar vistaðar.",
    gone: "Þú ert afskráð(ur). Engir fleiri póstar berast.",
    bad: "Hlekkurinn er ógildur",
    badSub: "Notaðu hlekkinn neðst í síðasta pósti frá okkur.",
    digest: "Helgin",
    digestOn: "Fá Helgina á fimmtudögum",
    pending: "Bíður staðfestingar",
    save: "Vista",
    follows: "Fylgist með",
    none: "Þú fylgist ekki með neinu.",
    stop: "Hætta",
    all: "Afskrá allt",
    kinds: { venue: "Staður", category: "Flokkur", organizer: "Skipuleggjandi" },
  },
  en: {
    title: "Your subscriptions",
    confirmed: "Thanks, that's confirmed.",
    saved: "Settings saved.",
    gone: "You're unsubscribed. No more emails will be sent.",
    bad: "This link is not valid",
    badSub: "Use the link at the bottom of our latest email.",
    digest: "The weekend email",
    digestOn: "Get the weekend email on Thursdays",
    pending: "Waiting for confirmation",
    save: "Save",
    follows: "Following",
    none: "You don't follow anything.",
    stop: "Stop",
    all: "Unsubscribe from everything",
    kinds: { venue: "Venue", category: "Category", organizer: "Organizer" },
  },
};

export default async function ManagePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  const s = t(lang);
  const q = await searchParams;
  const p = verifyToken(q.t);
  const data = p?.a === "manage" ? await getSubscriptions(p.c) : null;
  if (!data) {
    return (
      <Container className="max-w-2xl">
        <PageTitle>{c.title}</PageTitle>
        <EmptyState title={c.bad}>{c.badSub}</EmptyState>
      </Container>
    );
  }
  const hidden = (
    <>
      <input type="hidden" name="t" value={q.t} />
      <input type="hidden" name="lang" value={lang} />
    </>
  );
  const notice = q.afskrad ? c.gone : q.stadfest ? c.confirmed : q.vistad ? c.saved : null;
  return (
    <Container className="max-w-2xl">
      <PageTitle sub={data.contact.email}>{c.title}</PageTitle>
      {notice ? (
        <p role="status" className="mb-6 rounded-md bg-paper-3 p-4 font-semibold text-ink">
          {notice}
        </p>
      ) : null}

      {data.digest ? (
        <section className="rounded-md border border-line-strong bg-paper-2 p-5" aria-labelledby="digest">
          <h2 id="digest" className="display text-xl">
            {c.digest}
          </h2>
          {data.digest.confirmedAt ? (
            <form action={digestSettingsAction} className="mt-3 flex flex-wrap items-center gap-3">
              {hidden}
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" name="active" value="1" defaultChecked={data.digest.active} className="size-4 accent-[var(--ink)]" />
                {c.digestOn}
              </label>
              <select name="region" defaultValue={data.digest.region} aria-label={s.region} className="h-12 rounded-sm border border-line-strong bg-paper px-3 text-sm">
                {(Object.keys(s.regions) as (keyof typeof s.regions)[]).map((k) => (
                  <option key={k} value={k}>
                    {s.regions[k]}
                  </option>
                ))}
              </select>
              <button type="submit" className={buttonClass("secondary", "sm")}>
                {c.save}
              </button>
            </form>
          ) : (
            <p className="mt-2 text-ink-2">{c.pending}</p>
          )}
        </section>
      ) : null}

      <section className="mt-6 rounded-md border border-line-strong bg-paper-2 p-5" aria-labelledby="follows">
        <h2 id="follows" className="display text-xl">
          {c.follows}
        </h2>
        {data.follows.length === 0 ? (
          <p className="mt-2 text-ink-2">{c.none}</p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {data.follows.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="text-sm text-ink-2">{c.kinds[f.kind]} · </span>
                  {f.slug && f.kind !== "organizer" ? (
                    <Link href={`/${f.kind === "venue" ? "stadir" : "flokkar"}/${f.slug}`} className="font-semibold hover:underline">
                      {f.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{f.name}</span>
                  )}
                  {f.confirmed ? null : <span className="text-sm text-ink-2"> · {c.pending}</span>}
                </span>
                <form action={unfollowAction}>
                  {hidden}
                  <input type="hidden" name="followId" value={f.id} />
                  <button type="submit" className={buttonClass("secondary", "sm")}>
                    {c.stop}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={unsubscribeAllAction} className="mt-8">
        {hidden}
        <button type="submit" className="text-sm font-semibold text-red-text hover:underline">
          {c.all}
        </button>
      </form>
    </Container>
  );
}
