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
  return {
    title: say(lang, "Áskrift að pósti frá miðar: þínar stillingar", "Newsletter settings for email from miðar: your list"),
    description: say(lang, "Stjórnaðu póstinum frá miðar: Helginni á fimmtudögum og stöðum, flokkum og skipuleggjendum sem þú fylgist með. Afskráning með einum smelli.", "Manage your emails from miðar: the weekend email on Thursdays and the venues, categories and organizers you follow. Unsubscribe with one click."),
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
  de: { title: "Ihre Abos", confirmed: "Danke, das ist bestätigt.", saved: "Einstellungen gespeichert.", gone: "Sie sind abgemeldet. Es kommen keine weiteren E-Mails.", bad: "Dieser Link ist ungültig", badSub: "Nutzen Sie den Link unten in unserer letzten E-Mail.", digest: "Die Wochenend-Mail", digestOn: "Die Wochenend-Mail am Donnerstag erhalten", pending: "Wartet auf Bestätigung", save: "Speichern", follows: "Folgen", none: "Sie folgen nichts.", stop: "Beenden", all: "Alles abbestellen", kinds: { venue: "Ort", category: "Rubrik", organizer: "Veranstalter" } },
  fr: { title: "Vos abonnements", confirmed: "Merci, c'est confirmé.", saved: "Réglages enregistrés.", gone: "Vous êtes désabonné. Plus aucun e-mail ne sera envoyé.", bad: "Ce lien n'est pas valide", badSub: "Utilisez le lien en bas de notre dernier e-mail.", digest: "L'e-mail du week-end", digestOn: "Recevoir l'e-mail du week-end le jeudi", pending: "En attente de confirmation", save: "Enregistrer", follows: "Abonnements", none: "Vous ne suivez rien.", stop: "Arrêter", all: "Tout désabonner", kinds: { venue: "Lieu", category: "Catégorie", organizer: "Organisateur" } },
  es: { title: "Tus suscripciones", confirmed: "Gracias, está confirmado.", saved: "Ajustes guardados.", gone: "Te has dado de baja. No se enviarán más correos.", bad: "Este enlace no es válido", badSub: "Usa el enlace al final de nuestro último correo.", digest: "El correo del fin de semana", digestOn: "Recibir el correo del fin de semana los jueves", pending: "Pendiente de confirmación", save: "Guardar", follows: "Siguiendo", none: "No sigues nada.", stop: "Dejar de seguir", all: "Darse de baja de todo", kinds: { venue: "Lugar", category: "Categoría", organizer: "Organizador" } },
  it: { title: "I tuoi abbonamenti", confirmed: "Grazie, è confermato.", saved: "Impostazioni salvate.", gone: "Sei disiscritto. Non arriveranno altre email.", bad: "Questo link non è valido", badSub: "Usa il link in fondo alla nostra ultima email.", digest: "L'email del fine settimana", digestOn: "Ricevere l'email del fine settimana il giovedì", pending: "In attesa di conferma", save: "Salva", follows: "Seguiti", none: "Non segui nulla.", stop: "Smetti", all: "Disiscriviti da tutto", kinds: { venue: "Luogo", category: "Categoria", organizer: "Organizzatore" } },
  pl: { title: "Twoje subskrypcje", confirmed: "Dziękujemy, to jest potwierdzone.", saved: "Ustawienia zapisane.", gone: "Wypisano Cię. Nie wyślemy więcej maili.", bad: "Ten link jest nieważny", badSub: "Użyj linku na dole naszego ostatniego maila.", digest: "Mail weekendowy", digestOn: "Dostawać mail weekendowy w czwartki", pending: "Czeka na potwierdzenie", save: "Zapisz", follows: "Obserwowane", none: "Nic nie obserwujesz.", stop: "Przestań", all: "Wypisz się ze wszystkiego", kinds: { venue: "Miejsce", category: "Kategoria", organizer: "Organizator" } },
  zh: { title: "你的订阅", confirmed: "谢谢，已确认。", saved: "设置已保存。", gone: "你已退订。不会再发送邮件。", bad: "此链接无效", badSub: "请使用我们最近一封邮件底部的链接。", digest: "周末邮件", digestOn: "每周四接收周末邮件", pending: "等待确认", save: "保存", follows: "正在关注", none: "你还没有关注任何内容。", stop: "停止", all: "全部退订", kinds: { venue: "场地", category: "类别", organizer: "主办方" } },
  ja: { title: "購読の設定", confirmed: "確認できました。", saved: "設定を保存しました。", gone: "配信を停止しました。これ以上メールは届きません。", bad: "このリンクは無効です", badSub: "最新のメール末尾のリンクを使ってください。", digest: "週末メール", digestOn: "木曜日に週末メールを受け取る", pending: "確認待ち", save: "保存", follows: "フォロー中", none: "まだ何もフォローしていません。", stop: "やめる", all: "すべて解除", kinds: { venue: "会場", category: "カテゴリ", organizer: "主催者" } },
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
