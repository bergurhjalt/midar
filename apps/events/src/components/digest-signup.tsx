"use client";

import { Bell, Mail } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { fill } from "@/lib/locale";
import { digestAction, followAction, type FormState } from "@/server/email/actions";
import { useLang, useStrings } from "./lang";
import { cn } from "./ui";

const inputClass = "h-12 w-full rounded-sm border border-line-strong bg-paper px-4 text-sm placeholder:text-ink-2 focus:border-fg focus:outline-none";
const submitClass = "h-12 shrink-0 rounded-sm bg-ink px-5 text-sm font-semibold text-paper disabled:opacity-60";

function Message({ state, okText }: { state: FormState; okText: string }) {
  const s = useStrings();
  if (state.status === "idle") return null;
  const text = state.status === "ok" ? okText : state.error === "email" ? s.invalidEmail : s.tryAgain;
  return (
    <p role="status" className={cn("mt-3 text-sm", state.status === "ok" ? "text-fg" : "text-red-text")}>
      {text}
    </p>
  );
}

/** Honeypot: hidden from people and assistive tech, filled by naive bots. */
const Trap = () => (
  <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
    <label>
      Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
    </label>
  </div>
);

/** "Helgin": the Thursday weekend email, with a region choice. Double opt-in. */
export function DigestSignup({ className }: { className?: string }) {
  const lang = useLang();
  const s = useStrings();
  const id = useId();
  const [state, action, pending] = useActionState(digestAction, { status: "idle" });
  return (
    <section aria-labelledby={`${id}-t`} className={cn("relative rounded-md border border-line-strong bg-paper-2 p-6 sm:p-8", className)}>
      <div className="flex items-start gap-3">
        <Mail aria-hidden className="mt-1 size-6 shrink-0 text-red" />
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-t`} className="plakat text-2xl">
            {s.digestTitle}
          </h2>
          <p className="mt-1 text-ink-2">{s.digestSub}</p>
          {state.status === "ok" ? (
            <Message state={state} okText={s.digestSent} />
          ) : (
            <form action={action} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="lang" value={lang} />
              <Trap />
              <label htmlFor={`${id}-e`} className="sr-only">
                {s.email}
              </label>
              <input id={`${id}-e`} name="email" type="email" required autoComplete="email" placeholder={s.emailPlaceholder} className={inputClass} />
              <label htmlFor={`${id}-r`} className="sr-only">
                {s.region}
              </label>
              <select id={`${id}-r`} name="region" defaultValue="hofudborgarsvaedid" className={cn(inputClass, "sm:w-56")}>
                {(Object.keys(s.regions) as (keyof typeof s.regions)[]).map((k) => (
                  <option key={k} value={k}>
                    {s.regions[k]}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={pending} className={submitClass}>
                {s.signUp}
              </button>
            </form>
          )}
          {state.status === "error" ? <Message state={state} okText="" /> : null}
          <p className="mt-3 text-xs text-ink-2">{s.privacyNote}</p>
        </div>
      </div>
    </section>
  );
}

/** Follow a venue, category or organizer by email: a small disclosure with one field. */
export function FollowForm({ kind, targetId, name, className }: { kind: "venue" | "category" | "organizer"; targetId: string; name: string; className?: string }) {
  const lang = useLang();
  const s = useStrings();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(followAction, { status: "idle" });
  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-f`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-12 items-center gap-2 rounded-sm border border-line-strong bg-paper-2 px-5 text-sm font-semibold hover:bg-paper-3"
      >
        <Bell aria-hidden className="size-4" />
        {s.follow}
        <span className="sr-only">: {name}</span>
      </button>
      <div id={`${id}-f`} hidden={!open} className="mt-3 max-w-md rounded-md border border-line-strong bg-paper-2 p-4">
        <p className="text-sm">{fill(s.followTitle, { name })}</p>
        {state.status === "ok" ? (
          <Message state={state} okText={s.followSent} />
        ) : (
          <form action={action} className="mt-3 flex gap-2">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="targetId" value={targetId} />
            <Trap />
            <label htmlFor={`${id}-e`} className="sr-only">
              {s.email}
            </label>
            <input id={`${id}-e`} name="email" type="email" required autoComplete="email" placeholder={s.emailPlaceholder} className={inputClass} />
            <button type="submit" disabled={pending} className={submitClass}>
              {s.follow}
            </button>
          </form>
        )}
        {state.status === "error" ? <Message state={state} okText="" /> : null}
      </div>
    </div>
  );
}
