import { Button, EmailLayout, EventItem, Heading, Hr, Link, Text, colors, type EmailEvent } from "./components";
import { forLang } from "@/lib/say";

import type { Lang } from "@/lib/locale";

const COPY = {
  is: {
    footer: (manage: string) => (
      <>
        Þú færð þennan póst af því að netfangið var skráð á miðar. <Link href={manage} style={{ color: colors.muted }}>Stjórna áskrift eða afskrá</Link>.
      </>
    ),
    confirmDigestSubject: "Staðfestu skráningu á Helgina",
    confirmDigestBody: "Smelltu á hnappinn til að fá Helgina, það besta um helgina, á fimmtudögum.",
    confirmFollowSubject: (n: string) => `Staðfestu: fylgjast með ${n}`,
    confirmFollowBody: (n: string) => `Smelltu á hnappinn og við látum þig vita þegar eitthvað nýtt frá ${n} fer í sölu.`,
    confirm: "Staðfesta",
    ignore: "Ef þú baðst ekki um þetta máttu hunsa póstinn. Ekkert gerist nema smellt sé á hnappinn.",
    digestSubject: (d: string) => `Helgin ${d}`,
    digestIntro: (region: string) => `Það sem stendur upp úr um helgina: ${region}.`,
    picks: "Val ritstjórnar",
    weekend: "Um helgina",
    seeAll: "Allt um helgina",
    alertSubject: (n: number) => (n === 1 ? "Nýtt í sölu hjá því sem þú fylgist með" : `${n} nýir viðburðir í sölu hjá því sem þú fylgist með`),
    alertIntro: "Nýtt í sölu frá stöðum, flokkum og skipuleggjendum sem þú fylgist með:",
    from: "Frá",
  },
  en: {
    footer: (manage: string) => (
      <>
        You get this because this address signed up on miðar. <Link href={manage} style={{ color: colors.muted }}>Manage or unsubscribe</Link>.
      </>
    ),
    confirmDigestSubject: "Confirm your weekend email",
    confirmDigestBody: "Click the button to get the best of the weekend in Iceland, every Thursday.",
    confirmFollowSubject: (n: string) => `Confirm: follow ${n}`,
    confirmFollowBody: (n: string) => `Click the button and we'll let you know when something new from ${n} goes on sale.`,
    confirm: "Confirm",
    ignore: "If you didn't ask for this, ignore this email. Nothing happens unless you click the button.",
    digestSubject: (d: string) => `The weekend, ${d}`,
    digestIntro: (region: string) => `The standouts this weekend: ${region}.`,
    picks: "Editor's picks",
    weekend: "This weekend",
    seeAll: "Everything this weekend",
    alertSubject: (n: number) => (n === 1 ? "New on sale from what you follow" : `${n} new events on sale from what you follow`),
    alertIntro: "Just on sale from venues, categories and organizers you follow:",
    from: "From",
  },
} as const;

export const emailCopy = (lang: Lang) => forLang(lang, COPY);

export function ConfirmEmail({ lang, kind, name, confirmUrl, manageUrl }: { lang: Lang; kind: "digest" | "follow"; name?: string; confirmUrl: string; manageUrl: string }) {
  const c = forLang(lang, COPY);
  const body = kind === "digest" ? c.confirmDigestBody : c.confirmFollowBody(name ?? "");
  return (
    <EmailLayout lang={lang} preview={body} footer={c.footer(manageUrl)}>
      <Heading as="h1" style={{ fontSize: 22, margin: "0 0 8px" }}>
        {kind === "digest" ? c.confirmDigestSubject : c.confirmFollowSubject(name ?? "")}
      </Heading>
      <Text style={{ fontSize: 16, lineHeight: "24px" }}>{body}</Text>
      <Button href={confirmUrl}>{c.confirm}</Button>
      <Text style={{ color: colors.muted, fontSize: 13, marginTop: 20 }}>{c.ignore}</Text>
    </EmailLayout>
  );
}

export function DigestEmail({ lang, dateLabel, regionLabel, picks, events, seeAllUrl, manageUrl }: { lang: Lang; dateLabel: string; regionLabel: string; picks: EmailEvent[]; events: EmailEvent[]; seeAllUrl: string; manageUrl: string }) {
  const c = forLang(lang, COPY);
  return (
    <EmailLayout lang={lang} preview={c.digestIntro(regionLabel)} footer={c.footer(manageUrl)}>
      <Heading as="h1" style={{ fontSize: 24, margin: "0 0 4px" }}>
        {c.digestSubject(dateLabel)}
      </Heading>
      <Text style={{ fontSize: 15, color: colors.muted, marginTop: 0 }}>{c.digestIntro(regionLabel)}</Text>
      {picks.length ? (
        <>
          <Heading as="h2" style={{ fontSize: 16, textTransform: "uppercase", letterSpacing: 1, color: colors.accent, margin: "20px 0 10px" }}>
            {c.picks}
          </Heading>
          {picks.map((e) => (
            <EventItem key={e.url} e={e} />
          ))}
          <Hr style={{ borderColor: colors.border }} />
        </>
      ) : null}
      <Heading as="h2" style={{ fontSize: 16, textTransform: "uppercase", letterSpacing: 1, color: colors.accent, margin: "20px 0 10px" }}>
        {c.weekend}
      </Heading>
      {events.map((e) => (
        <EventItem key={e.url} e={e} />
      ))}
      <Button href={seeAllUrl}>{c.seeAll}</Button>
    </EmailLayout>
  );
}

export function AlertEmail({ lang, groups, manageUrl }: { lang: Lang; groups: { name: string; events: EmailEvent[] }[]; manageUrl: string }) {
  const c = forLang(lang, COPY);
  const n = groups.reduce((a, g) => a + g.events.length, 0);
  return (
    <EmailLayout lang={lang} preview={c.alertSubject(n)} footer={c.footer(manageUrl)}>
      <Heading as="h1" style={{ fontSize: 22, margin: "0 0 8px" }}>
        {c.alertSubject(n)}
      </Heading>
      <Text style={{ fontSize: 15, color: colors.muted }}>{c.alertIntro}</Text>
      {groups.map((g) => (
        <div key={g.name}>
          <Heading as="h2" style={{ fontSize: 15, color: colors.accent, margin: "18px 0 8px" }}>
            {c.from} {g.name}
          </Heading>
          {g.events.map((e) => (
            <EventItem key={e.url} e={e} />
          ))}
        </div>
      ))}
    </EmailLayout>
  );
}
