import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingButton } from "@/components/booking-button";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { Container, PageTitle } from "@/components/ui";
import { bookingAction } from "@/lib/booking";
import { toLang } from "@/lib/i18n";
import { restaurantLine } from "@/lib/restaurants";
import { restaurantBySlug, restaurantSlugMap } from "@/lib/restaurant-slug";
import { alternates } from "@/lib/seo";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  return [...restaurantSlugMap().keys()].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = restaurantBySlug(slug);
  if (!place) return { title: lang === "en" ? "Restaurant not found" : "Staður fannst ekki" };
  return {
    title: place.name,
    description: restaurantLine(place, lang),
    alternates: alternates(`/matur-og-drykkur/${slug}`, lang),
  };
}

export default async function RestaurantPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = restaurantBySlug(slug);
  if (!place) notFound();
  const action = bookingAction(place);
  const en = lang === "en";
  return (
    <Container className="pb-8">
      <div className="relative mt-6 aspect-[16/7] overflow-hidden bg-paper-3">
        <GeneratedPoster title={place.name} category="matur-og-drykkur" lang={lang} />
      </div>
      <PageTitle sub={restaurantLine(place, lang)}>{place.name}</PageTitle>
      {place.openingHours ? (
        <p className="mt-3 text-ink-2">
          {en ? "Hours in OpenStreetMap: " : "Opnunartími í OpenStreetMap: "}
          {place.openingHours}
        </p>
      ) : null}
      <div className="mt-6 hidden sm:block">
        <BookingButton action={action} lang={lang} />
      </div>
      {action ? (
        <>
          <style>{`@media (max-width: 639px) { footer { padding-bottom: 10rem; } }`}</style>
          <div className="h-24 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-paper p-3 sm:hidden">
            <BookingButton action={action} lang={lang} className="w-full" />
          </div>
        </>
      ) : null}
    </Container>
  );
}
