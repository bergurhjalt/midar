import { t, type Lang } from "./i18n";
import { say } from "./say";

/**
 * The few strings client components show, taken from the dictionary on the server and handed to
 * LangProvider as plain data. Functions become "{placeholder}" templates (filled with fill() from
 * lib/locale.ts), so the whole of i18n.ts stays on the server.
 */
export function clientStrings(lang: Lang) {
  const s = t(lang);
  return {
    save: s.save,
    saved: s.saved,
    saveLabel: s.saveLabel("{title}"),
    unsaveLabel: s.unsaveLabel("{title}"),
    share: s.share,
    linkCopied: s.linkCopied,
    copyLink: s.copyLink,
    subscribeCalendar: s.subscribeCalendar,
    subscribeCalendarHint: s.subscribeCalendarHint,
    follow: s.follow,
    followTitle: s.followTitle("{name}"),
    email: s.email,
    emailPlaceholder: s.emailPlaceholder,
    followSent: s.followSent,
    digestTitle: s.digestTitle,
    digestSub: s.digestSub,
    region: s.region,
    regions: s.regions,
    signUp: s.signUp,
    digestSent: s.digestSent,
    invalidEmail: s.invalidEmail,
    tryAgain: s.tryAgain,
    privacyNote: s.privacyNote,
    categoryBar: s.categoryBar,
    plan: { title: s.plan.title, pick: s.plan.pick, max: s.plan.max, make: s.plan.make(Number.NaN).replace("NaN", "{n}") },
    filters: withoutFunctions(s.filters),
    searchLabel: s.searchLabel,
    searchPlaceholder: s.searchPlaceholder,
    close: say(lang, "Loka", "Close"),
  };
}

/** Drops function-valued keys ("active: (n) => ...") so the object can cross to the client. */
function withoutFunctions<T extends Record<string, unknown>>(value: T): { [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: T[K] } {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v !== "function")) as never;
}

export type ClientStrings = ReturnType<typeof clientStrings>;
