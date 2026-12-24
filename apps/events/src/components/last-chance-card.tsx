import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { LastChanceLink } from "@/components/last-chance-link";
import { formatPrice } from "@/lib/format";
import { eventTitle, type Lang } from "@/lib/i18n";
import { pictureCredit } from "@/lib/images";
import { reasonLabel, type LastChanceReasonKind } from "@/lib/last-chance";
import { formatPlace } from "@/lib/place-name";
import { formatDateHeading, parseDay } from "@/lib/time";
import type { LastChanceItem } from "@/server/data/last-chance";

const BLOB_ORIGIN = "https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com/";

function sameOriginPicture(picture: NonNullable<LastChanceItem["event"]["picture"]>) {
  return {
    ...picture,
    variants: picture.variants.map((variant) => ({
      ...variant,
      url: variant.url.startsWith(BLOB_ORIGIN) ? `/hero-image/${variant.url.slice(BLOB_ORIGIN.length)}` : variant.url,
    })),
  };
}

function dayLabel(day: string, lang: Lang): string {
  return formatDateHeading(parseDay(day), lang);
}

export function LastChanceCard({
  item,
  lang,
  rail = false,
  priority = false,
  lead = false,
}: {
  item: LastChanceItem;
  lang: Lang;
  rail?: boolean;
  priority?: boolean;
  lead?: boolean;
}) {
  const event = item.event;
  const title = eventTitle(event, lang);
  const rawPhoto = event.picture && !event.picture.fromVenue ? event.picture : null;
  const photo = rawPhoto && priority ? sameOriginPicture(rawPhoto) : rawPhoto;
  const place = formatPlace(event.venueNames?.length ? event.venueNames : event.venueName, event.venueCity);
  const price = formatPrice(event.priceMin, event.priceMax, event.isFree, lang);
  const reason = reasonLabel(item.reason as LastChanceReasonKind, item.endDay, lang, dayLabel);
  const plan = item.type !== "bio";
  return (
    <article data-card="last-chance" data-reason={item.reason} className="lift group relative flex flex-col">
      <div className="poster relative overflow-hidden rounded-sm border border-line bg-paper-2">
        <div className="relative aspect-[4/3]" style={{ background: photo?.dominant ?? undefined }}>
          {photo ? (
            <StoredImage picture={photo} sizes={rail ? "240px" : lead ? "(min-width: 768px) 33vw, calc(100vw - 32px)" : "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"} targetWidth={lead ? 640 : 480} mark="event" priority={priority} />
          ) : (
            <GeneratedPoster title={title} category={event.categorySlug} lang={lang} variant="stamp" />
          )}
        </div>
      </div>
      {photo ? <ImageCredit text={pictureCredit(photo)} lang={lang} variant="caption" /> : null}
      <div className="mt-2.5 flex flex-col gap-0.5 px-0.5">
        <p data-reason-label className="text-sm font-semibold text-red-text">
          {reason}
        </p>
        <h2 className="display hyphens-auto break-words text-lg leading-snug sm:text-xl">
          <LastChanceLink href={item.href} slug={item.slug} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </LastChanceLink>
        </h2>
        {place ? <p className="text-sm break-words text-ink-2">{place}</p> : null}
        {price ? <p className="text-sm text-ink">{price}</p> : null}
        {plan ? (
          <Link href={`/kvoldid-thitt/${event.slug}`} className="relative z-10 mt-1 inline-flex min-h-12 items-center text-sm font-semibold underline underline-offset-4">
            {lang === "en" ? "Plan the evening" : "Skipuleggja kvöldið"}
          </Link>
        ) : null}
      </div>
    </article>
  );
}
