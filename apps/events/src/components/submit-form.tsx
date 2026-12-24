"use client";

import type { Lang } from "@/lib/locale";
import { useActionState, useState } from "react";
import { submitEventAction, type SubmitState } from "@/server/submit-actions";
import { useLang } from "./lang";
import { TimeField } from "./time-select";
import { cn } from "./ui";
import { forLang } from "@/lib/say";

const COPY = {
  is: {
    event: "Viðburðurinn",
    title: "Heiti viðburðar",
    description: "Lýsing",
    descriptionHint: "Hvað, hver og fyrir hvern. Við birtum textann eins og hann er.",
    date: "Dagsetning",
    time: "Byrjar kl.",
    endTime: "Lýkur kl. (valfrjálst)",
    hour: "Klukkustund",
    minute: "Mínúta",
    place: "Staður",
    venueName: "Heiti staðar",
    venueAddress: "Heimilisfang",
    city: "Bær",
    tickets: "Miðar og verð",
    ticketUrl: "Hlekkur á miðasölu",
    priceMin: "Verð frá (kr.)",
    priceMax: "Verð upp í (kr.)",
    free: "Aðgangur án miðasölu",
    category: "Flokkur",
    pick: "Veldu flokk",
    image: "Mynd (JPG, PNG eða WebP, mest 3 MB)",
    imageHint: "Þú staðfestir að þú megir birta myndina.",
    chooseImage: "Velja mynd",
    noImage: "Engin mynd valin",
    day: "Dagur",
    month: "Mánuður",
    year: "Ár",
    you: "Skipuleggjandi",
    organizerName: "Nafn skipuleggjanda",
    contactEmail: "Netfang (birtist ekki)",
    send: "Senda inn",
    ok: "Takk! Viðburðurinn fer í yfirlestur og birtist þegar hann hefur verið samþykktur.",
    error: "Athugaðu reitina sem eru merktir.",
    rate: "Of margar innsendingar í dag. Reyndu aftur á morgun.",
  },
  en: {
    event: "The event",
    title: "Event name",
    description: "Description",
    descriptionHint: "What, who and for whom. We publish the text as written.",
    date: "Date",
    time: "Starts at",
    endTime: "Ends at (optional)",
    hour: "Hour",
    minute: "Minute",
    place: "Venue",
    venueName: "Venue name",
    venueAddress: "Address",
    city: "Town",
    tickets: "Tickets and price",
    ticketUrl: "Ticket link",
    priceMin: "Price from (ISK)",
    priceMax: "Price up to (ISK)",
    free: "Entry with no ticket sale",
    category: "Category",
    pick: "Pick a category",
    image: "Image (JPG, PNG or WebP, up to 3 MB)",
    imageHint: "You confirm you have the right to publish the image.",
    chooseImage: "Choose image",
    noImage: "No image chosen",
    day: "Day",
    month: "Month",
    year: "Year",
    you: "Organizer",
    organizerName: "Organizer name",
    contactEmail: "Email (not published)",
    send: "Submit",
    ok: "Thanks! The event goes to review and is published once approved.",
    error: "Check the highlighted fields.",
    rate: "Too many submissions today. Please try again tomorrow.",
  },
  de: { event: "Die Veranstaltung", title: "Name der Veranstaltung", description: "Beschreibung", descriptionHint: "Was, wer und für wen. Wir veröffentlichen den Text unverändert.", date: "Datum", time: "Beginn um", endTime: "Ende um (optional)", hour: "Stunde", minute: "Minute", place: "Ort", venueName: "Name des Ortes", venueAddress: "Adresse", city: "Stadt", tickets: "Karten und Preis", ticketUrl: "Link zum Kartenverkauf", priceMin: "Preis ab (ISK)", priceMax: "Preis bis (ISK)", free: "Eintritt ohne Kartenverkauf", category: "Rubrik", pick: "Rubrik wählen", image: "Bild (JPG, PNG oder WebP, höchstens 3 MB)", imageHint: "Sie bestätigen, dass Sie das Bild veröffentlichen dürfen.", chooseImage: "Bild wählen", noImage: "Kein Bild gewählt", day: "Tag", month: "Monat", year: "Jahr", you: "Veranstalter", organizerName: "Name des Veranstalters", contactEmail: "E-Mail (wird nicht veröffentlicht)", send: "Absenden", ok: "Danke! Die Veranstaltung wird geprüft und nach der Freigabe veröffentlicht.", error: "Prüfen Sie die markierten Felder.", rate: "Heute zu viele Einsendungen. Versuchen Sie es morgen erneut." },
  fr: { event: "L'événement", title: "Nom de l'événement", description: "Description", descriptionHint: "Quoi, qui et pour qui. Nous publions le texte tel quel.", date: "Date", time: "Commence à", endTime: "Se termine à (facultatif)", hour: "Heure", minute: "Minute", place: "Lieu", venueName: "Nom du lieu", venueAddress: "Adresse", city: "Ville", tickets: "Billets et prix", ticketUrl: "Lien de billetterie", priceMin: "Prix à partir de (ISK)", priceMax: "Prix jusqu'à (ISK)", free: "Entrée sans billetterie", category: "Catégorie", pick: "Choisir une catégorie", image: "Image (JPG, PNG ou WebP, 3 Mo maximum)", imageHint: "Vous confirmez avoir le droit de publier l'image.", chooseImage: "Choisir une image", noImage: "Aucune image choisie", day: "Jour", month: "Mois", year: "Année", you: "Organisateur", organizerName: "Nom de l'organisateur", contactEmail: "E-mail (non publié)", send: "Envoyer", ok: "Merci ! L'événement sera relu et publié une fois accepté.", error: "Vérifiez les champs signalés.", rate: "Trop d'envois aujourd'hui. Réessayez demain." },
  es: { event: "El evento", title: "Nombre del evento", description: "Descripción", descriptionHint: "Qué, quién y para quién. Publicamos el texto tal cual.", date: "Fecha", time: "Empieza a las", endTime: "Termina a las (opcional)", hour: "Hora", minute: "Minuto", place: "Lugar", venueName: "Nombre del lugar", venueAddress: "Dirección", city: "Ciudad", tickets: "Entradas y precio", ticketUrl: "Enlace de venta", priceMin: "Precio desde (ISK)", priceMax: "Precio hasta (ISK)", free: "Entrada sin venta de entradas", category: "Categoría", pick: "Elige una categoría", image: "Imagen (JPG, PNG o WebP, máximo 3 MB)", imageHint: "Confirmas que puedes publicar la imagen.", chooseImage: "Elegir imagen", noImage: "Ninguna imagen elegida", day: "Día", month: "Mes", year: "Año", you: "Organizador", organizerName: "Nombre del organizador", contactEmail: "Correo (no se publica)", send: "Enviar", ok: "¡Gracias! El evento pasa a revisión y se publica cuando se aprueba.", error: "Revisa los campos marcados.", rate: "Demasiados envíos hoy. Inténtalo mañana." },
  it: { event: "L'evento", title: "Nome dell'evento", description: "Descrizione", descriptionHint: "Cosa, chi e per chi. Pubblichiamo il testo così com'è.", date: "Data", time: "Inizia alle", endTime: "Finisce alle (facoltativo)", hour: "Ora", minute: "Minuto", place: "Luogo", venueName: "Nome del luogo", venueAddress: "Indirizzo", city: "Città", tickets: "Biglietti e prezzo", ticketUrl: "Link per i biglietti", priceMin: "Prezzo da (ISK)", priceMax: "Prezzo fino a (ISK)", free: "Ingresso senza vendita di biglietti", category: "Categoria", pick: "Scegli una categoria", image: "Immagine (JPG, PNG o WebP, massimo 3 MB)", imageHint: "Confermi di poter pubblicare l'immagine.", chooseImage: "Scegli immagine", noImage: "Nessuna immagine scelta", day: "Giorno", month: "Mese", year: "Anno", you: "Organizzatore", organizerName: "Nome dell'organizzatore", contactEmail: "Email (non pubblicata)", send: "Invia", ok: "Grazie! L'evento va in revisione e viene pubblicato dopo l'approvazione.", error: "Controlla i campi segnalati.", rate: "Troppi invii oggi. Riprova domani." },
  pl: { event: "Wydarzenie", title: "Nazwa wydarzenia", description: "Opis", descriptionHint: "Co, kto i dla kogo. Publikujemy tekst bez zmian.", date: "Data", time: "Początek o", endTime: "Koniec o (opcjonalnie)", hour: "Godzina", minute: "Minuta", place: "Miejsce", venueName: "Nazwa miejsca", venueAddress: "Adres", city: "Miasto", tickets: "Bilety i cena", ticketUrl: "Link do sprzedaży", priceMin: "Cena od (ISK)", priceMax: "Cena do (ISK)", free: "Wstęp bez sprzedaży biletów", category: "Kategoria", pick: "Wybierz kategorię", image: "Zdjęcie (JPG, PNG lub WebP, maks. 3 MB)", imageHint: "Potwierdzasz, że możesz opublikować zdjęcie.", chooseImage: "Wybierz zdjęcie", noImage: "Nie wybrano zdjęcia", day: "Dzień", month: "Miesiąc", year: "Rok", you: "Organizator", organizerName: "Nazwa organizatora", contactEmail: "E-mail (niepublikowany)", send: "Wyślij", ok: "Dziękujemy! Wydarzenie trafia do sprawdzenia i pojawi się po akceptacji.", error: "Sprawdź zaznaczone pola.", rate: "Za dużo zgłoszeń dzisiaj. Spróbuj jutro." },
  zh: { event: "活动", title: "活动名称", description: "说明", descriptionHint: "内容、主办方和适合对象。我们按原文发布。", date: "日期", time: "开始时间", endTime: "结束时间（可选）", hour: "小时", minute: "分钟", place: "场地", venueName: "场地名称", venueAddress: "地址", city: "城镇", tickets: "门票和价格", ticketUrl: "购票链接", priceMin: "最低价（ISK）", priceMax: "最高价（ISK）", free: "无需购票入场", category: "类别", pick: "选择类别", image: "图片（JPG、PNG 或 WebP，最大 3 MB）", imageHint: "你确认有权发布这张图片。", chooseImage: "选择图片", noImage: "未选择图片", day: "日", month: "月", year: "年", you: "主办方", organizerName: "主办方名称", contactEmail: "邮箱（不公开）", send: "提交", ok: "谢谢！活动会先审核，通过后发布。", error: "请检查标出的字段。", rate: "今天提交次数过多。请明天再试。" },
  ja: { event: "イベント", title: "イベント名", description: "説明", descriptionHint: "内容、主催者、対象。文章はそのまま掲載します。", date: "日付", time: "開始", endTime: "終了（任意）", hour: "時", minute: "分", place: "会場", venueName: "会場名", venueAddress: "住所", city: "町", tickets: "チケットと料金", ticketUrl: "チケットのリンク", priceMin: "料金（下限、ISK）", priceMax: "料金（上限、ISK）", free: "チケット販売なしの入場", category: "カテゴリ", pick: "カテゴリを選ぶ", image: "画像（JPG、PNG、WebP、最大 3 MB）", imageHint: "画像を掲載する権利があることを確認します。", chooseImage: "画像を選ぶ", noImage: "画像が選ばれていません", day: "日", month: "月", year: "年", you: "主催者", organizerName: "主催者名", contactEmail: "メール（公開しません）", send: "送信", ok: "ありがとうございます。確認のあと、承認されれば掲載します。", error: "印の付いた欄を確認してください。", rate: "本日の送信が多すぎます。明日もう一度お試しください。" },
};

const field = "h-12 w-full rounded-md border border-line-strong bg-paper px-3 text-sm focus:border-fg focus:outline-none aria-[invalid=true]:border-accent";
const label = "mb-1 block text-sm font-semibold";

function F({ name, text, bad, ...rest }: { name: string; text: string; bad: (n: string) => true | undefined } & React.ComponentPropsWithoutRef<"input">) {
  return (
    <div>
      <label htmlFor={`s-${name}`} className={label}>
        {text}
      </label>
      <input id={`s-${name}`} name={name} aria-invalid={bad(name)} className={field} {...rest} />
    </div>
  );
}

const MONTH_LOCALE: Record<Lang, string> = { is: "is-IS", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pl: "pl-PL", zh: "zh-Hans", ja: "ja-JP" };
const monthNames = (lang: Lang) => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(MONTH_LOCALE[lang], { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 1))));
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Day, month and year as three selects, in the Icelandic order (dd.mm.yyyy), instead of the browser
 * date picker that follows the device locale. The server still receives one yyyy-mm-dd "date" field.
 */
function DateSelects({ c, lang, bad }: { c: (typeof COPY)["is"]; lang: Lang; bad: true | undefined }) {
  const [d, setD] = useState("");
  const [m, setM] = useState("");
  const [y, setY] = useState("");
  const year = new Date().getFullYear();
  const value = d && m && y ? `${y}-${pad(Number(m))}-${pad(Number(d))}` : "";
  const select = cn(field, "px-2");
  return (
    <fieldset className="sm:col-span-1">
      <legend className={label}>{c.date}</legend>
      <input type="hidden" name="date" value={value} />
      <div className="grid grid-cols-[5.75rem_1fr_5.75rem] gap-2">
        <select aria-label={c.day} required value={d} onChange={(e) => setD(e.target.value)} aria-invalid={bad} className={select}>
          <option value="">{c.day}</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}.
            </option>
          ))}
        </select>
        <select aria-label={c.month} required value={m} onChange={(e) => setM(e.target.value)} aria-invalid={bad} className={select}>
          <option value="">{c.month}</option>
          {monthNames(lang).map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label={c.year} required value={y} onChange={(e) => setY(e.target.value)} aria-invalid={bad} className={select}>
          <option value="">{c.year}</option>
          {[year, year + 1, year + 2].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

/** Organizer submission, no account. Everything lands in the admin review queue. */
export function SubmitForm({ categories }: { categories: { slug: string; name: string }[] }) {
  const lang = useLang();
  const c = forLang(lang, COPY);
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitEventAction, { status: "idle" });
  const [fileName, setFileName] = useState<string | null>(null);
  if (state.status === "ok") {
    return (
      <p role="status" className="rounded-md bg-paper-3 p-5 text-lg font-semibold text-ink">
        {c.ok}
      </p>
    );
  }
  const bad = (name: string) => (state.errors?.includes(name) ? true : undefined);
  return (
    <form action={action} encType="multipart/form-data" className="flex flex-col gap-8">
      <input type="hidden" name="lang" value={lang} />
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.status === "error" ? (
        <p role="alert" className="font-semibold text-red-text">
          {state.errors?.includes("rate") ? c.rate : c.error}
        </p>
      ) : null}

      <fieldset className="grid gap-4">
        <legend className="mb-2 display text-xl">{c.event}</legend>
        <F bad={bad} name="title" text={c.title} required minLength={3} maxLength={160} />
        <div>
          <label htmlFor="s-description" className={label}>
            {c.description}
          </label>
          <textarea id="s-description" name="description" rows={5} maxLength={4000} aria-invalid={bad("description")} className={cn(field, "h-auto py-2")} />
          <p className="mt-1 text-xs text-ink-2">{c.descriptionHint}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <DateSelects c={c} lang={lang} bad={bad("date")} />
          <TimeField name="time" label={c.time} hourLabel={c.hour} minuteLabel={c.minute} required invalid={bad("time")} fieldClass={field} />
          <TimeField name="endTime" label={c.endTime} hourLabel={c.hour} minuteLabel={c.minute} invalid={bad("endTime")} fieldClass={field} />
        </div>
        <div>
          <label htmlFor="s-category" className={label}>
            {c.category}
          </label>
          <select id="s-category" name="category" defaultValue="" className={field}>
            <option value="">{c.pick}</option>
            {categories.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p id="s-image-label" className={label}>
            {c.image}
          </p>
          {/* The native file button speaks the browser's language; this one is ours. The input stays in the tab order (sr-only, not display:none). */}
          <div className="flex flex-wrap items-center gap-3">
            <input id="s-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" aria-labelledby="s-image-label s-image-button" aria-invalid={bad("image")} className="peer sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
            <label id="s-image-button" htmlFor="s-image" className="inline-flex min-h-12 cursor-pointer items-center rounded-sm border border-ink bg-paper px-5 text-sm font-semibold hover:bg-ink hover:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              {c.chooseImage}
            </label>
            <span className="min-w-0 break-all text-sm text-ink-2">{fileName ?? c.noImage}</span>
          </div>
          <p className="mt-1 text-xs text-ink-2">{c.imageHint}</p>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 display text-xl">{c.place}</legend>
        <F bad={bad} name="venueName" text={c.venueName} required minLength={2} />
        <F bad={bad} name="venueAddress" text={c.venueAddress} />
        <F bad={bad} name="city" text={c.city} />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 display text-xl">{c.tickets}</legend>
        <div className="sm:col-span-3">
          <F bad={bad} name="ticketUrl" text={c.ticketUrl} type="url" placeholder="https://" />
        </div>
        <F bad={bad} name="priceMin" text={c.priceMin} inputMode="numeric" />
        <F bad={bad} name="priceMax" text={c.priceMax} inputMode="numeric" />
        <label className="inline-flex min-h-12 items-center gap-2 self-end text-sm font-semibold">
          <input type="checkbox" name="isFree" value="1" className="size-5 accent-[var(--ink)]" /> {c.free}
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 display text-xl">{c.you}</legend>
        <F bad={bad} name="organizerName" text={c.organizerName} required minLength={2} />
        <F bad={bad} name="contactEmail" text={c.contactEmail} type="email" required autoComplete="email" />
      </fieldset>

      <button type="submit" disabled={pending} className="h-12 self-start rounded-sm bg-ink px-7 font-semibold text-paper disabled:opacity-60">
        {c.send}
      </button>
    </form>
  );
}
