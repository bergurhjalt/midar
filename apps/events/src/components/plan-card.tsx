import { PlanTitle } from "@/components/plan-title";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { Badge } from "@/components/ui";
import { categoryDef, categoryLabel } from "@/lib/categories";
import { walkLabel, type EveningPlan } from "@/lib/date-plan";
import { formatPrice } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { pictureCredit, type Picture } from "@/lib/images";
import { formatTime } from "@/lib/time";

/** One evening idea: a real picture or the typographic poster, and one action that opens the plan. */
export function PlanCard({
  plan,
  lang,
  eventPicture,
  priority = false,
  heading = "h2",
}: {
  plan: EveningPlan;
  lang: Lang;
  eventPicture?: Picture | null;
  priority?: boolean;
  heading?: "h2" | "h3";
}) {
  const Heading = heading;
  const en = lang === "en";
  const restaurant = plan.steps.find((step) => step.kind === "restaurant");
  const event = plan.steps.find((step) => step.kind === "event");
  const restaurantPicture = plan.picture?.origin === "restaurant" ? plan.picture : null;
  const ownEvent = eventPicture && !eventPicture.fromVenue ? eventPicture : plan.picture && plan.picture.origin !== "restaurant" && !plan.picture.fromVenue ? plan.picture : null;
  const picture = restaurantPicture ?? ownEvent;
  const href = restaurant?.href ?? event?.href ?? "/hugmyndir";
  const external = Boolean(!restaurant && event?.external);
  const dinner = restaurant?.when ? formatTime(new Date(restaurant.when), lang) : null;
  const show = event?.when ? formatTime(new Date(event.when), lang) : null;
  const walk = walkLabel(plan.walkMin, lang);
  const price = formatPrice(plan.priceMin, plan.priceMax, false, lang);
  const category = plan.categorySlug ? categoryDef(plan.categorySlug) : null;
  const eyebrow = [restaurant ? (en ? "Food" : "Matur") : null, category ? categoryLabel(category, lang) : event ? (en ? "an event" : "viðburður") : null].filter(Boolean).join(en ? " and " : " og ");
  const timeLine = [dinner && restaurant ? `${dinner} ${restaurant.title}` : restaurant?.title, show && event ? `${show} ${event.title}` : event?.title, walk, price].filter(Boolean).join(" · ");
  const action = en ? "See the idea" : "Sjá hugmyndina";

  return (
    <article data-card="plan" className="place-lift relative flex h-full flex-col overflow-hidden rounded-md border border-line bg-paper-2">
      <div className="relative aspect-[3/2] bg-paper-3">
        {picture ? <StoredImage picture={picture} sizes="(min-width: 1024px) 380px, (min-width: 820px) 45vw, 360px" alt="" priority={priority} mark={restaurantPicture ? "restaurant" : "event"} /> : <GeneratedPoster title={en ? plan.titleEn : plan.titleIs} category={plan.categorySlug ?? "matur-og-drykkur"} lang={lang} />}
        {category ? (
          <span className="absolute left-3 top-3">
            <Badge>{categoryLabel(category, lang)}</Badge>
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        {eyebrow ? <p className="font-serif text-[17px] italic leading-[22px] text-ink-2">{eyebrow}</p> : null}
        <Heading className="display hyphens-auto break-words text-[20px] leading-6 sm:text-[22px] sm:leading-[26px]">
          {external ? (
            <a href={href} rel="noopener noreferrer" className="after:absolute after:inset-0 after:content-['']">
              <PlanTitle plan={plan} en={en} />
            </a>
          ) : (
            <Link href={href} className="after:absolute after:inset-0 after:content-['']">
              <PlanTitle plan={plan} en={en} />
            </Link>
          )}
        </Heading>
        {timeLine ? <p className="break-words text-sm leading-5 text-ink-2">{timeLine}</p> : null}
        {pictureCredit(restaurantPicture) ? <p data-credit className="text-xs text-ink-2">{en ? "Photo: " : "Mynd: "}{pictureCredit(restaurantPicture)}</p> : null}
        <div className="relative z-10 mt-auto pt-3">
          {external ? (
            <a href={href} rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded-sm border border-line-strong bg-paper px-4 text-sm font-semibold hover:bg-paper-3">
              {action}
            </a>
          ) : (
            <Link href={href} className="inline-flex min-h-12 items-center rounded-sm border border-line-strong bg-paper px-4 text-sm font-semibold hover:bg-paper-3">
              {action}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
