"use client";

import { useActionState } from "react";
import { submitEventAction, type SubmitState } from "@/server/submit-actions";
import { useLang } from "./lang";
import { cn } from "./ui";

const COPY = {
  is: {
    event: "Viðburðurinn",
    title: "Heiti viðburðar",
    description: "Lýsing",
    descriptionHint: "Hvað, hver og fyrir hvern. Við birtum textann eins og hann er.",
    date: "Dagsetning",
    time: "Byrjar kl.",
    endTime: "Lýkur kl. (valfrjálst)",
    place: "Staður",
    venueName: "Heiti staðar",
    venueAddress: "Heimilisfang",
    city: "Bær",
    tickets: "Miðar og verð",
    ticketUrl: "Hlekkur á miðasölu",
    priceMin: "Verð frá (kr.)",
    priceMax: "Verð upp í (kr.)",
    free: "Ókeypis aðgangur",
    category: "Flokkur",
    pick: "Veldu flokk",
    image: "Mynd (JPG, PNG eða WebP, mest 3 MB)",
    imageHint: "Þú staðfestir að þú megir birta myndina.",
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
    place: "Venue",
    venueName: "Venue name",
    venueAddress: "Address",
    city: "Town",
    tickets: "Tickets and price",
    ticketUrl: "Ticket link",
    priceMin: "Price from (ISK)",
    priceMax: "Price up to (ISK)",
    free: "Free entry",
    category: "Category",
    pick: "Pick a category",
    image: "Image (JPG, PNG or WebP, up to 3 MB)",
    imageHint: "You confirm you have the right to publish the image.",
    you: "Organizer",
    organizerName: "Organizer name",
    contactEmail: "Email (not published)",
    send: "Submit",
    ok: "Thanks! The event goes to review and is published once approved.",
    error: "Check the highlighted fields.",
    rate: "Too many submissions today. Please try again tomorrow.",
  },
};

const field = "h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm focus:border-fg focus:outline-none aria-[invalid=true]:border-accent";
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

/** Organizer submission, no account. Everything lands in the admin review queue. */
export function SubmitForm({ categories }: { categories: { slug: string; name: string }[] }) {
  const lang = useLang();
  const c = COPY[lang];
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitEventAction, { status: "idle" });
  if (state.status === "ok") {
    return (
      <p role="status" className="rounded-2xl bg-accent-soft p-5 text-lg font-semibold text-accent-soft-fg">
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
        <p role="alert" className="font-semibold text-accent">
          {state.errors?.includes("rate") ? c.rate : c.error}
        </p>
      ) : null}

      <fieldset className="grid gap-4">
        <legend className="mb-2 font-display text-xl font-bold">{c.event}</legend>
        <F bad={bad} name="title" text={c.title} required minLength={3} maxLength={160} />
        <div>
          <label htmlFor="s-description" className={label}>
            {c.description}
          </label>
          <textarea id="s-description" name="description" rows={5} maxLength={4000} aria-invalid={bad("description")} className={cn(field, "h-auto py-2")} />
          <p className="mt-1 text-xs text-muted">{c.descriptionHint}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <F bad={bad} name="date" text={c.date} type="date" required />
          <F bad={bad} name="time" text={c.time} type="time" required />
          <F bad={bad} name="endTime" text={c.endTime} type="time" />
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
          <label htmlFor="s-image" className={label}>
            {c.image}
          </label>
          <input id="s-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={bad("image")} className="block text-sm" />
          <p className="mt-1 text-xs text-muted">{c.imageHint}</p>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 font-display text-xl font-bold">{c.place}</legend>
        <F bad={bad} name="venueName" text={c.venueName} required minLength={2} />
        <F bad={bad} name="venueAddress" text={c.venueAddress} />
        <F bad={bad} name="city" text={c.city} />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 font-display text-xl font-bold">{c.tickets}</legend>
        <div className="sm:col-span-3">
          <F bad={bad} name="ticketUrl" text={c.ticketUrl} type="url" placeholder="https://" />
        </div>
        <F bad={bad} name="priceMin" text={c.priceMin} inputMode="numeric" />
        <F bad={bad} name="priceMax" text={c.priceMax} inputMode="numeric" />
        <label className="inline-flex items-center gap-2 self-end pb-3 text-sm font-semibold">
          <input type="checkbox" name="isFree" value="1" className="size-4 accent-accent" /> {c.free}
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-display text-xl font-bold">{c.you}</legend>
        <F bad={bad} name="organizerName" text={c.organizerName} required minLength={2} />
        <F bad={bad} name="contactEmail" text={c.contactEmail} type="email" required autoComplete="email" />
      </fieldset>

      <button type="submit" disabled={pending} className="h-12 self-start rounded-full bg-fg px-7 font-semibold text-bg disabled:opacity-60">
        {c.send}
      </button>
    </form>
  );
}
