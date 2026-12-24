"use client";

import { useLang } from "@/components/lang";
import type { Lang } from "@/lib/locale";

const COPY: Record<Lang, { title: string; retry: string }> = {
  is: { title: "Eitthvað fór úrskeiðis.", retry: "Reyna aftur" },
  en: { title: "Something went wrong.", retry: "Try again" },
  de: { title: "Etwas ist schiefgelaufen.", retry: "Erneut versuchen" },
  fr: { title: "Un problème est survenu.", retry: "Réessayer" },
  es: { title: "Algo ha fallado.", retry: "Reintentar" },
  it: { title: "Qualcosa è andato storto.", retry: "Riprova" },
  pl: { title: "Coś poszło nie tak.", retry: "Spróbuj ponownie" },
  zh: { title: "出了点问题。", retry: "重试" },
  ja: { title: "問題が起きました。", retry: "再試行" },
};

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const copy = COPY[useLang()];
  return (
    <div role="alert" className="mx-auto max-w-lg px-4 py-16 text-center">
      <p className="text-lg font-semibold">{copy.title}</p>
      <button type="button" onClick={reset} className="mt-4 inline-flex h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper">
        {copy.retry}
      </button>
    </div>
  );
}
