import type { Metadata } from "next";
import { Container, EmptyState, PageTitle, buttonClass } from "@/components/ui";
import { toLang } from "@/lib/i18n";
import { confirmAction } from "@/server/email/actions";
import { describeToken } from "@/server/email/subscriptions";
import { forLang } from "@/lib/say";

export const metadata: Metadata = { title: "Staðfesta", robots: { index: false, follow: false } };

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string; villa?: string }> };

const COPY = {
  is: {
    title: "Staðfesta skráningu",
    digest: "Þú ert að skrá þig á Helgina, vikulegan póst á fimmtudögum með því besta um helgina.",
    follow: (n: string) => `Þú ert að byrja að fylgjast með ${n}. Við sendum póst þegar eitthvað nýtt fer í sölu.`,
    button: "Staðfesta",
    bad: "Hlekkurinn er útrunninn eða ógildur",
    badSub: "Skráðu þig aftur og við sendum nýjan hlekk.",
  },
  en: {
    title: "Confirm",
    digest: "You're signing up for the weekend email, every Thursday with the best of the weekend.",
    follow: (n: string) => `You're about to follow ${n}. We'll email you when something new goes on sale.`,
    button: "Confirm",
    bad: "This link has expired or is not valid",
    badSub: "Sign up again and we'll send a new link.",
  },
};

/** Shows what the link will do and asks for one click; mail scanners that open links confirm nothing. */
export default async function ConfirmPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  const { t: token, villa } = await searchParams;
  const info = token && !villa ? await describeToken(token) : null;
  return (
    <Container className="max-w-2xl">
      <PageTitle>{c.title}</PageTitle>
      {info ? (
        <form action={confirmAction} className="mt-2">
          <input type="hidden" name="t" value={token} />
          <input type="hidden" name="lang" value={lang} />
          <p className="text-lg">{info.kind === "digest" ? c.digest : c.follow(info.name ?? "")}</p>
          <button type="submit" className={buttonClass("primary", "lg", "mt-6")}>
            {c.button}
          </button>
        </form>
      ) : (
        <EmptyState title={c.bad}>{c.badSub}</EmptyState>
      )}
    </Container>
  );
}
