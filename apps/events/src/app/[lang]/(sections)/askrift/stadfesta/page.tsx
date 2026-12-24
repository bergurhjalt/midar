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
  de: { title: "Bestätigen", digest: "Sie melden sich für die Wochenend-Mail an, jeden Donnerstag mit dem Besten vom Wochenende.", follow: (n: string) => `Sie beginnen, ${n} zu folgen. Wir schreiben Ihnen, wenn etwas Neues in den Verkauf geht.`, button: "Bestätigen", bad: "Dieser Link ist abgelaufen oder ungültig", badSub: "Melden Sie sich erneut an, dann schicken wir einen neuen Link." },
  fr: { title: "Confirmer", digest: "Vous vous inscrivez à l'e-mail du week-end, chaque jeudi avec le meilleur du week-end.", follow: (n: string) => `Vous allez suivre ${n}. Nous vous écrirons quand quelque chose de nouveau sera en vente.`, button: "Confirmer", bad: "Ce lien a expiré ou n'est pas valide", badSub: "Inscrivez-vous à nouveau et nous enverrons un nouveau lien." },
  es: { title: "Confirmar", digest: "Te estás apuntando al correo del fin de semana, cada jueves con lo mejor del fin de semana.", follow: (n: string) => `Vas a seguir ${n}. Te escribiremos cuando algo nuevo salga a la venta.`, button: "Confirmar", bad: "Este enlace ha caducado o no es válido", badSub: "Apúntate de nuevo y te enviaremos un enlace nuevo." },
  it: { title: "Conferma", digest: "Ti stai iscrivendo all'email del fine settimana, ogni giovedì con il meglio del fine settimana.", follow: (n: string) => `Stai per seguire ${n}. Ti scriveremo quando qualcosa di nuovo sarà in vendita.`, button: "Conferma", bad: "Questo link è scaduto o non è valido", badSub: "Iscriviti di nuovo e ti invieremo un nuovo link." },
  pl: { title: "Potwierdź", digest: "Zapisujesz się na mail weekendowy, w każdy czwartek z najlepszymi propozycjami na weekend.", follow: (n: string) => `Zaczynasz obserwować ${n}. Napiszemy, gdy coś nowego trafi do sprzedaży.`, button: "Potwierdź", bad: "Ten link wygasł albo jest nieważny", badSub: "Zapisz się ponownie, a wyślemy nowy link." },
  zh: { title: "确认", digest: "你正在订阅周末邮件，每周四发送周末精选。", follow: (n: string) => `你即将关注 ${n}。有新内容开售时我们会发邮件。`, button: "确认", bad: "此链接已过期或无效", badSub: "请重新订阅，我们会发送新链接。" },
  ja: { title: "確認", digest: "週末メールに登録します。毎週木曜日に週末のおすすめを送ります。", follow: (n: string) => `${n} のフォローを始めます。新しい販売が始まったらメールします。`, button: "確認", bad: "このリンクは期限切れか無効です", badSub: "もう一度登録すると、新しいリンクを送ります。" },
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
