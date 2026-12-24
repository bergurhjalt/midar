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

const MONTHS = {
  is: ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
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
          {forLang(lang, MONTHS).map((name, i) => (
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
    <form action={action} className="flex flex-col gap-8">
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
