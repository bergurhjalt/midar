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
  de: {
    footer: (manage: string) => (<>Sie erhalten diese E-Mail, weil diese Adresse auf miðar eingetragen wurde. <Link href={manage} style={{ color: colors.muted }}>Abo verwalten oder abbestellen</Link>.</>),
    confirmDigestSubject: "Wochenend-Mail bestätigen",
    confirmDigestBody: "Klicken Sie auf den Knopf, um jeden Donnerstag das Beste vom Wochenende in Island zu erhalten.",
    confirmFollowSubject: (n: string) => `Bestätigen: ${n} folgen`,
    confirmFollowBody: (n: string) => `Klicken Sie auf den Knopf, und wir sagen Bescheid, wenn etwas Neues von ${n} in den Verkauf geht.`,
    confirm: "Bestätigen",
    ignore: "Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail. Ohne Klick auf den Knopf passiert nichts.",
    digestSubject: (d: string) => `Das Wochenende, ${d}`,
    digestIntro: (region: string) => `Was am Wochenende heraussticht: ${region}.`,
    picks: "Auswahl der Redaktion",
    weekend: "Am Wochenende",
    seeAll: "Alles am Wochenende",
    alertSubject: (n: number) => (n === 1 ? "Neu im Verkauf bei dem, dem Sie folgen" : `${n} neue Veranstaltungen im Verkauf bei dem, dem Sie folgen`),
    alertIntro: "Neu im Verkauf von Orten, Rubriken und Veranstaltern, denen Sie folgen:",
    from: "Von",
  },
  fr: {
    footer: (manage: string) => (<>Vous recevez cet e-mail parce que cette adresse s’est inscrite sur miðar. <Link href={manage} style={{ color: colors.muted }}>Gérer ou se désabonner</Link>.</>),
    confirmDigestSubject: "Confirmez l'e-mail du week-end",
    confirmDigestBody: "Cliquez sur le bouton pour recevoir chaque jeudi le meilleur du week-end en Islande.",
    confirmFollowSubject: (n: string) => `Confirmer : suivre ${n}`,
    confirmFollowBody: (n: string) => `Cliquez sur le bouton et nous vous préviendrons quand quelque chose de nouveau de ${n} sera en vente.`,
    confirm: "Confirmer",
    ignore: "Si vous n'avez pas demandé ceci, ignorez cet e-mail. Rien ne se passe sans le clic.",
    digestSubject: (d: string) => `Le week-end, ${d}`,
    digestIntro: (region: string) => `Ce qui se démarque ce week-end : ${region}.`,
    picks: "Choix de la rédaction",
    weekend: "Ce week-end",
    seeAll: "Tout le week-end",
    alertSubject: (n: number) => (n === 1 ? "Nouveau en vente parmi ce que vous suivez" : `${n} nouveaux événements en vente parmi ce que vous suivez`),
    alertIntro: "Nouveautés en vente des lieux, catégories et organisateurs que vous suivez :",
    from: "De",
  },
  es: {
    footer: (manage: string) => (<>Recibes este correo porque esta dirección se apuntó en miðar. <Link href={manage} style={{ color: colors.muted }}>Gestionar o darse de baja</Link>.</>),
    confirmDigestSubject: "Confirma el correo del fin de semana",
    confirmDigestBody: "Pulsa el botón para recibir cada jueves lo mejor del fin de semana en Islandia.",
    confirmFollowSubject: (n: string) => `Confirmar: seguir ${n}`,
    confirmFollowBody: (n: string) => `Pulsa el botón y te avisaremos cuando algo nuevo de ${n} salga a la venta.`,
    confirm: "Confirmar",
    ignore: "Si no pediste esto, ignora este correo. No ocurre nada si no pulsas el botón.",
    digestSubject: (d: string) => `El fin de semana, ${d}`,
    digestIntro: (region: string) => `Lo más destacado este fin de semana: ${region}.`,
    picks: "Selección de la redacción",
    weekend: "Este fin de semana",
    seeAll: "Todo el fin de semana",
    alertSubject: (n: number) => (n === 1 ? "Nuevo a la venta de lo que sigues" : `${n} eventos nuevos a la venta de lo que sigues`),
    alertIntro: "Recién a la venta de lugares, categorías y organizadores que sigues:",
    from: "De",
  },
  it: {
    footer: (manage: string) => (<>Ricevi questa email perché questo indirizzo si è iscritto su miðar. <Link href={manage} style={{ color: colors.muted }}>Gestisci o disiscriviti</Link>.</>),
    confirmDigestSubject: "Conferma l'email del fine settimana",
    confirmDigestBody: "Clicca il pulsante per ricevere ogni giovedì il meglio del fine settimana in Islanda.",
    confirmFollowSubject: (n: string) => `Conferma: segui ${n}`,
    confirmFollowBody: (n: string) => `Clicca il pulsante e ti avviseremo quando qualcosa di nuovo di ${n} sarà in vendita.`,
    confirm: "Conferma",
    ignore: "Se non hai chiesto questo, ignora l'email. Senza il clic non succede nulla.",
    digestSubject: (d: string) => `Il fine settimana, ${d}`,
    digestIntro: (region: string) => `Ciò che spicca questo fine settimana: ${region}.`,
    picks: "Scelte della redazione",
    weekend: "Questo fine settimana",
    seeAll: "Tutto il fine settimana",
    alertSubject: (n: number) => (n === 1 ? "Nuovo in vendita tra ciò che segui" : `${n} nuovi eventi in vendita tra ciò che segui`),
    alertIntro: "Appena in vendita da luoghi, categorie e organizzatori che segui:",
    from: "Da",
  },
  pl: {
    footer: (manage: string) => (<>Dostajesz tę wiadomość, bo ten adres zapisano na miðar. <Link href={manage} style={{ color: colors.muted }}>Zarządzaj albo wypisz się</Link>.</>),
    confirmDigestSubject: "Potwierdź mail weekendowy",
    confirmDigestBody: "Kliknij przycisk, aby w każdy czwartek dostawać najlepsze propozycje na weekend na Islandii.",
    confirmFollowSubject: (n: string) => `Potwierdź: obserwuj ${n}`,
    confirmFollowBody: (n: string) => `Kliknij przycisk, a damy znać, gdy coś nowego od ${n} trafi do sprzedaży.`,
    confirm: "Potwierdź",
    ignore: "Jeśli o to nie prosiłeś, zignoruj tę wiadomość. Bez kliknięcia nic się nie stanie.",
    digestSubject: (d: string) => `Weekend, ${d}`,
    digestIntro: (region: string) => `To, co wyróżnia się w ten weekend: ${region}.`,
    picks: "Wybór redakcji",
    weekend: "W weekend",
    seeAll: "Cały weekend",
    alertSubject: (n: number) => (n === 1 ? "Nowość w sprzedaży wśród tego, co obserwujesz" : `${n} nowe wydarzenia w sprzedaży wśród tego, co obserwujesz`),
    alertIntro: "Właśnie w sprzedaży od miejsc, kategorii i organizatorów, których obserwujesz:",
    from: "Od",
  },
  zh: {
    footer: (manage: string) => (<>你收到这封邮件，是因为这个地址在 miðar 上登记过。<Link href={manage} style={{ color: colors.muted }}>管理或退订</Link>。</>),
    confirmDigestSubject: "确认周末邮件",
    confirmDigestBody: "点击按钮，每周四收到冰岛周末精选。",
    confirmFollowSubject: (n: string) => `确认：关注 ${n}`,
    confirmFollowBody: (n: string) => `点击按钮。${n} 有新内容开售时我们会通知你。`,
    confirm: "确认",
    ignore: "如果不是你申请的，请忽略这封邮件。不点击按钮就不会有任何变化。",
    digestSubject: (d: string) => `周末，${d}`,
    digestIntro: (region: string) => `本周末值得一看：${region}。`,
    picks: "编辑精选",
    weekend: "本周末",
    seeAll: "本周末全部",
    alertSubject: (n: number) => (n === 1 ? "你关注的内容有新开售" : `你关注的内容有 ${n} 场新开售`),
    alertIntro: "你关注的场地、类别和主办方刚刚开售：",
    from: "来自",
  },
  ja: {
    footer: (manage: string) => (<>このメールは、このアドレスが miðar に登録されたため届いています。<Link href={manage} style={{ color: colors.muted }}>設定または配信停止</Link>。</>),
    confirmDigestSubject: "週末メールを確認",
    confirmDigestBody: "ボタンを押すと、毎週木曜日にアイスランドの週末のおすすめが届きます。",
    confirmFollowSubject: (n: string) => `確認: ${n} をフォロー`,
    confirmFollowBody: (n: string) => `ボタンを押すと、${n} の新しい販売が始まったときに知らせます。`,
    confirm: "確認",
    ignore: "心当たりがなければ、このメールは無視してください。ボタンを押さない限り何も起きません。",
    digestSubject: (d: string) => `週末、${d}`,
    digestIntro: (region: string) => `今週末の注目: ${region}。`,
    picks: "編集部のおすすめ",
    weekend: "今週末",
    seeAll: "今週末のすべて",
    alertSubject: (n: number) => (n === 1 ? "フォロー中から新しい販売" : `フォロー中から新しい販売 ${n} 件`),
    alertIntro: "フォロー中の会場、カテゴリ、主催者から販売開始:",
    from: "から",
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
