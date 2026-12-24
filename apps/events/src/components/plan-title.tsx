import type { EveningPlan } from "@/lib/date-plan";
import type { Lang } from "@/lib/locale";

export function planTitleText(plan: Pick<EveningPlan, "titleIs" | "titleEn" | "titles">, lang: Lang): string {
  return plan.titles?.[lang] ?? (lang === "en" ? plan.titleEn : plan.titleIs);
}

/**
 * A plan's heading. On the Icelandic page the place after the colon can be a name a source only gives
 * in English; that part gets lang="en" so it is read in English.
 */
export function PlanTitle({ plan, lang }: { plan: Pick<EveningPlan, "titleIs" | "titleEn" | "titles" | "placeIs" | "placeIsLang">; lang: Lang }) {
  const title = planTitleText(plan, lang);
  const place = plan.placeIs;
  if (place && plan.placeIsLang === "en" && title.endsWith(place)) {
    return (
      <>
        {title.slice(0, title.length - place.length)}
        <span lang="en">{place}</span>
      </>
    );
  }
  return <>{title}</>;
}
