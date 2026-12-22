import type { EveningPlan } from "@/lib/date-plan";

/**
 * A plan's heading. On the Icelandic page the place after the colon can be a name a source only gives
 * in English; that part gets lang="en" so it is read in English.
 */
export function PlanTitle({ plan, en }: { plan: Pick<EveningPlan, "titleIs" | "titleEn" | "placeIs" | "placeIsLang">; en: boolean }) {
  if (en) return <>{plan.titleEn}</>;
  const place = plan.placeIs;
  if (place && plan.placeIsLang === "en" && plan.titleIs.endsWith(place)) {
    return (
      <>
        {plan.titleIs.slice(0, plan.titleIs.length - place.length)}
        <span lang="en">{place}</span>
      </>
    );
  }
  return <>{plan.titleIs}</>;
}
