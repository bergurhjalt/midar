import { ExternalLink as ExternalIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { StoredImage } from "@/components/cards/stored-image";
import { PlanCalendarLink, PlanDayGuard, PlanOpenBeacon, PlanShareButton, PlanStartForm, PlanSwapLink } from "@/components/evening-plan-client";
import { ExternalLink } from "@/components/external-link";
import { Link } from "@/components/lang";
import { Container, EmptyState, PageTitle, buttonClass } from "@/components/ui";
import {
  eveningPath,
  hoursLine,
  nextCandidate,
  occurrenceDays,
  planNoun,
  swapHref,
  walkLine,
  type PlanPlace,
} from "@/lib/evening-plan";
import { formatPrice } from "@/lib/format";
import { eventTitle, localize, toLang, type Lang } from "@/lib/i18n";
import { pictureCredit, type Picture } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { formatTime, formatWeekdayDate, reykjavikClock, reykjavikDay } from "@/lib/time";
import { loadEveningPlan } from "@/server/evening-plan";
import { listEventSlugs } from "@/server/data/events";
import { twiceFailedUrls, unhealthyUrls } from "@/server/link-check";
import { forLang, say } from "@/lib/say";

export const dynamic = "force-static";
export const revalidate = 300;
export const dynamicParams = true;

type Props = { params: Promise<{ lang: string; slug: string }> };

/** Default plans for upcoming events. Query variants are rewritten to a dynamic page. */
export async function generateStaticParams() {
  if (!process.env.DATABASE_URL) return [];
  try {
    const rows = await listEventSlugs();
    return rows.map((row) => ({ slug: row.slug }));
  } catch {
    return [];
  }
}

const COPY = {
  is: {
    title: "Kvöldið þitt",
    sub: "Kvöldverður, viðburðurinn og eitthvað eftir á, raðað eftir tíma og gönguleið.",
    dinner: "Kvöldverður á undan",
    lunch: "Hádegisverður eða kaffi á undan",
    event: "Viðburðurinn",
    after: "Eftir á",
    swap: "Skipta",
    share: "Deila plani",
    calendar: "Setja í dagatal",
    copied: "Hlekkur afritaður",
    hoursUnknown: "Opnunartími ÓSTAÐFEST",
    endUnknown: "Áætluð lok ÓSTAÐFEST",
    noDinner: "Við fundum engan veitingastað með borðabókun í göngufæri. Sjá alla staði í nágrenninu.",
    noAfter: "Við fundum engan bar eða kaffihús í göngufæri sem er opið eftir viðburðinn. Sjá alla staði í nágrenninu.",
    timeUnknown: "Tími ÓSTAÐFEST",
    book: "Panta borð",
    atDineout: "hjá Dineout",
    atNoona: "hjá Noona",
    noPoint: "Staðsetning staðarins er ekki skráð, svo við getum ekki reiknað gönguleiðir.",
    fallback: "Einn staður í planinu er ekki lengur í boði, við settum annan í staðinn.",
    past: "Þessi sýning er liðin eða felld niður.",
    next: "Næsta sýning",
    allEvents: "Sjá dagskrá",
    nearby: "Matur og drykkur",
    tickets: "Miðar",
    suggested: "Tillaga: byrja kl. 19:00",
    noFixed: "Sýningin hefur engan fastan upphafstíma.",
    startLabel: "Byrja kl.",
    dayLabel: "Dagur",
    apply: "Sýna planið",
    dineout: "Skoða laus borð hjá Dineout",
    noona: "Skoða laus borð hjá Noona",
    missing: "Viðburður fannst ekki",
  },
  en: {
    title: "Your evening",
    sub: "Dinner, the event and something after, timed by start and walking distance.",
    dinner: "Dinner before",
    lunch: "Lunch or coffee before",
    event: "The event",
    after: "After",
    swap: "Swap",
    share: "Share plan",
    calendar: "Add to calendar",
    copied: "Link copied",
    hoursUnknown: "Opening hours UNCONFIRMED",
    endUnknown: "Estimated end UNCONFIRMED",
    noDinner: "We found no restaurant with table booking within walking distance. See all places nearby.",
    noAfter: "We found no bar or cafe within walking distance that is open after the event. See all places nearby.",
    timeUnknown: "Time UNCONFIRMED",
    book: "Book a table",
    atDineout: "on Dineout",
    atNoona: "on Noona",
    noPoint: "The venue location is not recorded, so we cannot work out walking distances.",
    fallback: "One place in this plan is no longer available, we put another one in.",
    past: "This showing is past or cancelled.",
    next: "Next showing",
    allEvents: "See what's on",
    nearby: "Food and drink",
    tickets: "Tickets",
    suggested: "Suggestion: start at 19:00",
    noFixed: "This exhibition has no fixed start time.",
    startLabel: "Start at",
    dayLabel: "Day",
    apply: "Show the plan",
    dineout: "Check table availability on Dineout",
    noona: "Check table availability on Noona",
    missing: "Event not found",
  },
  de: {
    title: "Ihr Abend",
    sub: "Abendessen, die Veranstaltung und etwas danach, nach Zeit und Fußweg geordnet.",
    dinner: "Abendessen davor",
    lunch: "Mittagessen oder Kaffee davor",
    event: "Die Veranstaltung",
    after: "Danach",
    swap: "Tauschen",
    share: "Plan teilen",
    calendar: "Zum Kalender hinzufügen",
    copied: "Link kopiert",
    hoursUnknown: "Öffnungszeiten UNBESTÄTIGT",
    endUnknown: "Geschätztes Ende UNBESTÄTIGT",
    noDinner: "Kein Restaurant mit Tischreservierung in Gehweite. Alle Orte in der Nähe ansehen.",
    noAfter: "Keine Bar und kein Café in Gehweite, die nach der Veranstaltung offen sind. Alle Orte in der Nähe ansehen.",
    timeUnknown: "Uhrzeit UNBESTÄTIGT",
    book: "Tisch reservieren",
    atDineout: "bei Dineout",
    atNoona: "bei Noona",
    noPoint: "Der Ort der Veranstaltung ist nicht erfasst, deshalb können wir keine Fußwege berechnen.",
    fallback: "Ein Ort in diesem Plan ist nicht mehr verfügbar. Wir haben einen anderen eingesetzt.",
    past: "Diese Vorstellung ist vorbei oder abgesagt.",
    next: "Nächste Vorstellung",
    allEvents: "Programm ansehen",
    nearby: "Essen und Trinken",
    tickets: "Karten",
    suggested: "Vorschlag: Beginn um 19:00",
    noFixed: "Diese Ausstellung hat keine feste Startzeit.",
    startLabel: "Beginn um",
    dayLabel: "Tag",
    apply: "Plan zeigen",
    dineout: "Freie Tische bei Dineout prüfen",
    noona: "Freie Tische bei Noona prüfen",
    missing: "Veranstaltung nicht gefunden",
  },
  fr: {
    title: "Votre soirée",
    sub: "Le dîner, l'événement et quelque chose après, selon l'heure et la marche.",
    dinner: "Dîner avant",
    lunch: "Déjeuner ou café avant",
    event: "L'événement",
    after: "Après",
    swap: "Changer",
    share: "Partager le plan",
    calendar: "Ajouter au calendrier",
    copied: "Lien copié",
    hoursUnknown: "Horaires non confirmés",
    endUnknown: "Fin estimée non confirmée",
    noDinner: "Aucun restaurant avec réservation à distance de marche. Voir tous les lieux proches.",
    noAfter: "Aucun bar ni café à distance de marche ouvert après l'événement. Voir tous les lieux proches.",
    timeUnknown: "Heure non confirmée",
    book: "Réserver une table",
    atDineout: "via Dineout",
    atNoona: "via Noona",
    noPoint: "Le lieu n'est pas enregistré, nous ne pouvons pas calculer la marche.",
    fallback: "Un lieu de ce plan n'est plus disponible, nous en avons mis un autre.",
    past: "Cette séance est passée ou annulée.",
    next: "Séance suivante",
    allEvents: "Voir le programme",
    nearby: "Manger et boire",
    tickets: "Billets",
    suggested: "Suggestion : commencer à 19:00",
    noFixed: "Cette exposition n'a pas d'heure de début fixe.",
    startLabel: "Commencer à",
    dayLabel: "Jour",
    apply: "Afficher le plan",
    dineout: "Voir les tables libres sur Dineout",
    noona: "Voir les tables libres sur Noona",
    missing: "Événement introuvable",
  },
  es: {
    title: "Tu noche",
    sub: "La cena, el evento y algo después, según la hora y la distancia a pie.",
    dinner: "Cena antes",
    lunch: "Comida o café antes",
    event: "El evento",
    after: "Después",
    swap: "Cambiar",
    share: "Compartir el plan",
    calendar: "Añadir al calendario",
    copied: "Enlace copiado",
    hoursUnknown: "Horario sin confirmar",
    endUnknown: "Fin estimado sin confirmar",
    noDinner: "No encontramos un restaurante con reserva a poca distancia. Ver todos los sitios cercanos.",
    noAfter: "No encontramos un bar o café cercano abierto después del evento. Ver todos los sitios cercanos.",
    timeUnknown: "Hora sin confirmar",
    book: "Reservar mesa",
    atDineout: "a través de Dineout",
    atNoona: "a través de Noona",
    noPoint: "La ubicación no está registrada, así que no podemos calcular la caminata.",
    fallback: "Un sitio de este plan ya no está disponible; pusimos otro.",
    past: "Esta sesión ya pasó o fue cancelada.",
    next: "Siguiente sesión",
    allEvents: "Ver la agenda",
    nearby: "Comer y beber",
    tickets: "Entradas",
    suggested: "Sugerencia: empezar a las 19:00",
    noFixed: "Esta exposición no tiene una hora de inicio fija.",
    startLabel: "Empezar a las",
    dayLabel: "Día",
    apply: "Mostrar el plan",
    dineout: "Ver mesas libres en Dineout",
    noona: "Ver mesas libres en Noona",
    missing: "Evento no encontrado",
  },
  it: {
    title: "La tua serata",
    sub: "La cena, l'evento e qualcosa dopo, in base all'orario e alla camminata.",
    dinner: "Cena prima",
    lunch: "Pranzo o caffè prima",
    event: "L'evento",
    after: "Dopo",
    swap: "Cambia",
    share: "Condividi il piano",
    calendar: "Aggiungi al calendario",
    copied: "Link copiato",
    hoursUnknown: "Orari non confermati",
    endUnknown: "Fine stimata non confermata",
    noDinner: "Nessun ristorante con prenotazione a distanza percorribile. Vedi tutti i posti vicini.",
    noAfter: "Nessun bar o caffè vicino aperto dopo l'evento. Vedi tutti i posti vicini.",
    timeUnknown: "Orario non confermato",
    book: "Prenota un tavolo",
    atDineout: "tramite Dineout",
    atNoona: "tramite Noona",
    noPoint: "La posizione non è registrata, quindi non possiamo calcolare la camminata.",
    fallback: "Un posto di questo piano non è più disponibile, ne abbiamo messo un altro.",
    past: "Questa replica è passata o annullata.",
    next: "Prossima replica",
    allEvents: "Vedi il programma",
    nearby: "Cibo e bevande",
    tickets: "Biglietti",
    suggested: "Suggerimento: iniziare alle 19:00",
    noFixed: "Questa mostra non ha un orario di inizio fisso.",
    startLabel: "Iniziare alle",
    dayLabel: "Giorno",
    apply: "Mostra il piano",
    dineout: "Controlla i tavoli liberi su Dineout",
    noona: "Controlla i tavoli liberi su Noona",
    missing: "Evento non trovato",
  },
  pl: {
    title: "Twój wieczór",
    sub: "Kolacja, wydarzenie i coś potem, ułożone według czasu i drogi pieszo.",
    dinner: "Kolacja przed",
    lunch: "Obiad albo kawa przed",
    event: "Wydarzenie",
    after: "Potem",
    swap: "Zamień",
    share: "Udostępnij plan",
    calendar: "Dodaj do kalendarza",
    copied: "Link skopiowany",
    hoursUnknown: "Godziny otwarcia NIEPOTWIERDZONE",
    endUnknown: "Szacowany koniec NIEPOTWIERDZONY",
    noDinner: "Nie znaleźliśmy restauracji z rezerwacją stolika w zasięgu spaceru. Zobacz wszystkie miejsca w pobliżu.",
    noAfter: "Nie znaleźliśmy baru ani kawiarni w zasięgu spaceru, które są otwarte po wydarzeniu. Zobacz wszystkie miejsca w pobliżu.",
    timeUnknown: "Godzina NIEPOTWIERDZONA",
    book: "Zarezerwuj stolik",
    atDineout: "w Dineout",
    atNoona: "w Noona",
    noPoint: "Położenie miejsca nie jest zapisane, więc nie możemy policzyć drogi pieszo.",
    fallback: "Jedno miejsce w tym planie nie jest już dostępne. Wstawiliśmy inne.",
    past: "Ten seans już minął albo został odwołany.",
    next: "Następny seans",
    allEvents: "Zobacz program",
    nearby: "Jedzenie i picie",
    tickets: "Bilety",
    suggested: "Propozycja: początek o 19:00",
    noFixed: "Ta wystawa nie ma stałej godziny rozpoczęcia.",
    startLabel: "Początek o",
    dayLabel: "Dzień",
    apply: "Pokaż plan",
    dineout: "Sprawdź wolne stoliki w Dineout",
    noona: "Sprawdź wolne stoliki w Noona",
    missing: "Nie znaleziono wydarzenia",
  },
  zh: {
    title: "你的夜晚",
    sub: "晚餐、活动和之后的安排，按时间和步行距离排序。",
    dinner: "之前的晚餐",
    lunch: "之前的午餐或咖啡",
    event: "活动",
    after: "之后",
    swap: "更换",
    share: "分享计划",
    calendar: "加入日历",
    copied: "链接已复制",
    hoursUnknown: "营业时间未确认",
    endUnknown: "预计结束时间未确认",
    noDinner: "步行范围内没有可订位的餐厅。查看附近的全部场所。",
    noAfter: "步行范围内没有活动结束后仍营业的酒吧或咖啡馆。查看附近的全部场所。",
    timeUnknown: "时间未确认",
    book: "订位",
    atDineout: "在 Dineout",
    atNoona: "在 Noona",
    noPoint: "场所位置没有记录，因此无法计算步行距离。",
    fallback: "计划中有一个场所已不可用，我们换了另一个。",
    past: "这场已结束或已取消。",
    next: "下一场",
    allEvents: "查看活动",
    nearby: "餐饮",
    tickets: "门票",
    suggested: "建议：19:00 开始",
    noFixed: "这场展览没有固定开始时间。",
    startLabel: "开始于",
    dayLabel: "日期",
    apply: "显示计划",
    dineout: "在 Dineout 查看空位",
    noona: "在 Noona 查看空位",
    missing: "找不到活动",
  },
  ja: {
    title: "あなたの夜",
    sub: "夕食、イベント、その後を、時刻と徒歩の距離で並べます。",
    dinner: "前の夕食",
    lunch: "前の昼食かコーヒー",
    event: "イベント",
    after: "その後",
    swap: "入れ替え",
    share: "計画を共有",
    calendar: "カレンダーに追加",
    copied: "リンクをコピーしました",
    hoursUnknown: "営業時間は未確認",
    endUnknown: "終了見込みは未確認",
    noDinner: "歩ける距離に席を予約できるレストランが見つかりません。近くの場所をすべて見る。",
    noAfter: "歩ける距離に、イベントの後も開いているバーやカフェが見つかりません。近くの場所をすべて見る。",
    timeUnknown: "時刻は未確認",
    book: "席を予約",
    atDineout: "Dineout で",
    atNoona: "Noona で",
    noPoint: "会場の位置が記録されていないため、徒歩の距離を計算できません。",
    fallback: "この計画の場所の一つが使えなくなったので、別の場所に替えました。",
    past: "この回は終了したか中止です。",
    next: "次の回",
    allEvents: "予定を見る",
    nearby: "食事と飲み物",
    tickets: "チケット",
    suggested: "提案：19:00 開始",
    noFixed: "この展覧会に決まった開始時刻はありません。",
    startLabel: "開始",
    dayLabel: "日",
    apply: "計画を表示",
    dineout: "Dineout で空席を確認",
    noona: "Noona で空席を確認",
    missing: "イベントが見つかりません",
  },
} as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const loaded = await loadEveningPlan(slug, {});
  if (loaded.plan.kind === "missing") return { title: forLang(lang, COPY).missing, robots: { index: false, follow: true } };
  const titleName = lang === "en" ? loaded.titleEn ?? loaded.title : loaded.title;
  const title =
    lang === "is"
      ? `${titleName}: kvöldið þitt, matur, viðburður og eftir á`
      : lang === "en"
        ? `${titleName}: your evening, dinner, event and after`
        : `${titleName}: ${forLang(lang, COPY).title}`;
  return {
    title,
    description: forLang(lang, COPY).sub,
    alternates: alternates(`/kvoldid-thitt/${slug}`, lang),
    robots: { index: false, follow: true },
    openGraph: { title, description: forLang(lang, COPY).sub, url: localize(`/kvoldid-thitt/${slug}`, lang) },
  };
}

function providerLine(place: PlanPlace, lang: Lang): string | null {
  const href = place.action?.href ?? "";
  if (href.includes("dineout.is")) return forLang(lang, COPY).atDineout;
  if (href.includes("noona.is")) return forLang(lang, COPY).atNoona;
  return null;
}

function StepCard({
  time,
  kicker,
  name,
  range,
  walk,
  hours,
  picture,
  credit,
  lang,
  actionHref,
  actionLabel,
  provider,
  book,
  swapHrefValue,
  subject,
}: {
  time: string;
  kicker: string;
  name: string;
  range: string | null;
  walk: string | null;
  hours: string | null;
  picture: Picture | null;
  credit: string | null;
  lang: Lang;
  actionHref: string | null;
  actionLabel: string | null;
  provider?: string | null;
  book?: boolean;
  swapHrefValue: string | null;
  subject: string;
}) {
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
      <p className="pt-3 font-serif text-lg italic tabular-nums text-ink">{time}</p>
      <article className="overflow-hidden rounded-sm border border-line bg-paper-2">
        <div className="relative aspect-[16/9] w-full bg-paper-3">
          {picture ? <StoredImage picture={picture} sizes="(min-width: 768px) 640px, 100vw" targetWidth={640} alt="" /> : <GeneratedPoster title={name} category={null} lang={lang} size="hero" />}
          {picture && credit ? <ImageCredit text={credit} lang={lang} /> : null}
        </div>
        <div className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-ink-2">{kicker}</p>
          <h2 className="display text-xl">{name}</h2>
          {range ? <p className="font-serif italic text-ink">{range}</p> : null}
          {walk ? <p>{walk}</p> : null}
          {hours ? <p>{hours}</p> : null}
          <div className="mt-1 flex flex-col gap-2">
            {actionHref && actionLabel ? (
              <ExternalLink href={actionHref} lang={lang} className={buttonClass(book ? "primary" : "secondary", "lg", "min-h-12 w-full scroll-mb-[calc(9rem+env(safe-area-inset-bottom))]")}>
                {actionLabel}
                <ExternalIcon aria-hidden className="size-4 opacity-70" />
              </ExternalLink>
            ) : null}
            {book && provider ? <p className="text-center text-xs text-ink-2">{provider}</p> : null}
            {swapHrefValue ? <PlanSwapLink href={swapHrefValue} subject={subject} label={forLang(lang, COPY).swap} /> : null}
          </div>
        </div>
      </article>
    </li>
  );
}

export default async function EveningPlanPage({ params }: Props) {
  const { slug, lang } = await params;
  return <EveningPlanView slug={slug} lang={lang} raw={{}} />;
}

export async function EveningPlanView({ slug, lang: l, raw }: { slug: string; lang: string; raw: Record<string, string | string[] | undefined> }) {
  const lang = toLang(l);
  const c = forLang(lang, COPY);
  const loaded = await loadEveningPlan(slug, raw);
  if (loaded.plan.kind === "missing") notFound();
  const deadSites = await twiceFailedUrls("website");
  const badBookings = await unhealthyUrls("booking");
  const liveHref = (href: string | null | undefined) => (href && !deadSites.has(href) ? href : null);
  const bookHref = (href: string | null | undefined) => (href && !badBookings.has(href) ? href : null);
  const noun = loaded.plan.kind === "plan" ? planNoun(loaded.plan.event.categorySlug, lang) : planNoun(null, lang);

  if (loaded.plan.kind === "past") {
    const next = loaded.plan.nextStart;
    return (
      <Container>
        <PageTitle>{c.title}</PageTitle>
        <EmptyState title={noun.past}>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {next ? (
              <Link href={eveningPath(slug, { dagur: reykjavikDay(next) })} className={buttonClass("primary", "md")}>
                {noun.next}
              </Link>
            ) : null}
            <Link href="/vidburdir" className={buttonClass("secondary", "md")}>
              {c.allEvents}
            </Link>
          </div>
        </EmptyState>
      </Container>
    );
  }

  const plan = loaded.plan;
  const title = eventTitle({ title: plan.event.title, titleEn: loaded.titleEn && loaded.titleEn !== plan.event.title ? loaded.titleEn : null }, lang);
  const query = loaded.query;
  const dinnerNext = plan.dinner ? nextCandidate(plan.dinnerPool, plan.dinner.id) : null;
  const afterNext = plan.after ? nextCandidate(plan.afterPool, plan.after.id) : null;
  const dinnerSwap = dinnerNext && plan.dinner && dinnerNext.id !== plan.dinner.id ? localize(swapHref(slug, query, dinnerNext.id, plan.after?.id ?? query.eftir), lang) : null;
  const afterSwap = afterNext && plan.after && afterNext.id !== plan.after.id ? localize(swapHref(slug, query, plan.dinner?.id ?? query.matur, afterNext.id), lang) : null;
  const planDay = reykjavikDay(plan.showing.start);
  const lastDay = plan.event.occurrences.flatMap((occurrence) => occurrenceDays(occurrence)).sort().at(-1) ?? planDay;
  const calendarQuery = new URLSearchParams();
  if (query.syning) calendarQuery.set("syning", query.syning);
  calendarQuery.set("dagur", query.dagur ?? planDay);
  if (query.byrjar) calendarQuery.set("byrjar", query.byrjar);
  else if (!plan.showing.timeUnconfirmed && plan.showing.allDay) calendarQuery.set("byrjar", reykjavikClock(plan.showing.start));
  if (plan.dinner) calendarQuery.set("matur", plan.dinner.id);
  if (plan.after) calendarQuery.set("eftir", plan.after.id);
  if (lang !== "is") calendarQuery.set("lang", lang);
  const calendarHref = `/dagatal/kvoldid-thitt/${slug}.ics${calendarQuery.toString() ? `?${calendarQuery}` : ""}`;
  const price = formatPrice(plan.showing.occurrence.priceMin ?? plan.event.priceMin, plan.showing.occurrence.priceMax ?? plan.event.priceMax, false, lang);
  const ticket = plan.showing.occurrence.ticketUrl ?? plan.event.ticketUrl;
  const eventPicture = plan.event.picture;
  const fallbackNote = plan.dinnerFallback || plan.afterFallback;

  return (
    <Container className="pb-[calc(9rem+env(safe-area-inset-bottom))] md:pb-8">
      <PlanOpenBeacon subject={slug} />
      <PlanDayGuard day={planDay} lastDay={lastDay} />
      <PageTitle sub={c.sub}>{c.title}</PageTitle>
      <p className="text-ink-2">
        {title}
        {" · "}
        {formatWeekdayDate(plan.showing.start, lang)}
      </p>
      {plan.showing.allDay ? (
        <div className="mt-4">
          <p className="text-ink-2">{noun.noFixed}</p>
          {plan.showing.timeUnconfirmed ? <p className="mt-2 font-semibold">{c.timeUnknown}</p> : null}
          {plan.showing.suggestedStart ? <p className="mt-2 font-semibold">{c.suggested.replace(/\d{2}:\d{2}/, formatTime(plan.showing.start, lang))}</p> : null}
          <PlanStartForm
            day={planDay}
            dayValue={planDay.split("-").reverse().join(".")}
            hour={plan.showing.timeUnconfirmed ? "" : reykjavikClock(plan.showing.start).slice(0, 2)}
            minute={plan.showing.timeUnconfirmed ? "" : reykjavikClock(plan.showing.start).slice(3, 5)}
            needTime={plan.showing.timeUnconfirmed}
            syning={query.syning}
            labels={{ day: c.dayLabel, start: c.startLabel, apply: c.apply, needTime: say(lang, "Veldu upphafstíma fyrst.", "Choose a start time first."), hour: say(lang, "Klukkustund", "Hour"), minute: say(lang, "Mínúta", "Minute") }}
          />
        </div>
      ) : null}
      {fallbackNote ? (
        <p role="status" className="mt-4 rounded-sm bg-paper-3 p-4 font-semibold">
          {c.fallback}
        </p>
      ) : null}
      {plan.noVenuePoint ? <p className="mt-4">{c.noPoint}</p> : null}

      <ol className="mt-8 flex flex-col gap-6">
        {plan.dinner && plan.dinnerStart && plan.dinnerEnd ? (
          <StepCard
            time={formatTime(plan.dinnerStart, lang)}
            kicker={plan.beforeKind === "lunch" ? c.lunch : c.dinner}
            name={plan.dinner.name}
            range={`${formatTime(plan.dinnerStart, lang)} ${say(lang, "til", "to")} ${formatTime(plan.dinnerEnd, lang)}`}
            walk={walkLine(plan.dinnerWalk, lang)}
            hours={hoursLine(plan.dinner, lang, plan.dinnerStart)}
            picture={plan.dinner.picture}
            credit={plan.dinner.pictureCredit}
            lang={lang}
            actionHref={plan.dinner.action?.kind === "book" ? bookHref(plan.dinner.action.href) : null}
            actionLabel={plan.dinner.action?.kind === "book" && bookHref(plan.dinner.action.href) ? c.book : null}
            provider={providerLine(plan.dinner, lang)}
            book
            swapHrefValue={dinnerSwap}
            subject={slug}
          />
        ) : !plan.noVenuePoint ? (
          <li>
            <p>
              {c.noDinner}{" "}
              <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
                {c.nearby}
              </Link>
            </p>
          </li>
        ) : null}

        <StepCard
          time={plan.showing.timeUnconfirmed ? "" : formatTime(plan.showing.start, lang)}
          kicker={c.event}
          name={title}
          range={plan.showing.timeUnconfirmed ? c.timeUnknown : `${formatTime(plan.showing.start, lang)}${plan.eventEnd ? ` ${say(lang, "til", "to")} ${formatTime(plan.eventEnd, lang)}` : ""}${plan.eventEndEstimated ? ` · ${c.endUnknown}` : ""}`}
          walk={null}
          hours={[plan.event.venueName, price].filter(Boolean).join(" · ") || null}
          picture={eventPicture}
          credit={eventPicture ? pictureCredit(eventPicture) : null}
          lang={lang}
          actionHref={ticket}
          actionLabel={ticket ? c.tickets : null}
          swapHrefValue={null}
          subject={slug}
        />

        {plan.after && plan.afterStart && plan.afterEnd ? (
          <StepCard
            time={formatTime(plan.afterStart, lang)}
            kicker={c.after}
            name={plan.after.name}
            range={`${formatTime(plan.afterStart, lang)} ${say(lang, "til", "to")} ${formatTime(plan.afterEnd, lang)}`}
            walk={walkLine(plan.afterWalk, lang)}
            hours={hoursLine(plan.after, lang, plan.afterStart)}
            picture={plan.after.picture}
            credit={plan.after.pictureCredit}
            lang={lang}
            actionHref={plan.after.action?.kind === "book" ? bookHref(plan.after.action.href) : liveHref(plan.after.action?.href ?? plan.after.href)}
            actionLabel={plan.after.action?.kind === "book" ? (bookHref(plan.after.action.href) ? c.book : null) : liveHref(plan.after.action?.href ?? plan.after.href) ? (say(lang, "Vefsíða", "Website")) : null}
            provider={plan.after.action?.kind === "book" ? providerLine(plan.after, lang) : null}
            book={plan.after.action?.kind === "book"}
            swapHrefValue={afterSwap}
            subject={slug}
          />
        ) : !plan.noVenuePoint ? (
          <li>
            <p>
              {c.noAfter}{" "}
              <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
                {c.nearby}
              </Link>
            </p>
          </li>
        ) : null}
      </ol>

      <div className="mt-8 hidden flex-wrap gap-2 md:flex">
        <PlanShareButton title={c.title} text={title} subject={slug} label={c.share} copiedLabel={c.copied} />
        <PlanCalendarLink href={calendarHref} subject={slug} label={c.calendar} />
      </div>
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper/95 px-4 py-2 backdrop-blur-md md:hidden" data-plan-bar>
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-2">
          <PlanShareButton title={c.title} text={title} subject={slug} label={c.share} copiedLabel={c.copied} />
          <PlanCalendarLink href={calendarHref} subject={slug} label={c.calendar} />
        </div>
      </div>
    </Container>
  );
}
