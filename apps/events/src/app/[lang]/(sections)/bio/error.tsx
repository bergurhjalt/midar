"use client";

import { useLang } from "@/components/lang";
import type { Lang } from "@/lib/locale";

const COPY: Record<Lang, { title: string; retry: string }> = {
  is: { title: "Ekki tókst að sækja sýningarnar.", retry: "Reyna aftur" },
  en: { title: "The showtimes could not be loaded.", retry: "Try again" },
  de: { title: "Die Vorstellungen konnten nicht geladen werden.", retry: "Erneut versuchen" },
  fr: { title: "Les séances n’ont pas pu être chargées.", retry: "Réessayer" },
  es: { title: "No se pudieron cargar las sesiones.", retry: "Reintentar" },
  it: { title: "Non è stato possibile caricare gli orari.", retry: "Riprova" },
  pl: { title: "Nie udało się wczytać seansów.", retry: "Spróbuj ponownie" },
  zh: { title: "无法加载场次。", retry: "重试" },
  ja: { title: "上映時間を読み込めませんでした。", retry: "再試行" },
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
