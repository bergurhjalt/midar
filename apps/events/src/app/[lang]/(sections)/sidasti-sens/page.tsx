import type { Metadata } from "next";
import { preload } from "react-dom";
import { Suspense } from "react";
import { LastChanceCard } from "@/components/last-chance-card";
import { ChipRow } from "@/components/chip-row";
import { Link } from "@/components/lang";
import { ShareButton } from "@/components/share-button";
import { UsageBeacon } from "@/components/usage-beacon";
import { Chip, Container, EmptyState, PageTitle } from "@/components/ui";
import { toLang, type Lang } from "@/lib/i18n";
import { imgAttrs } from "@/lib/images";
import type { LastChanceType } from "@/lib/last-chance";
import { alternates, openGraph } from "@/lib/seo";
import { listLastChance } from "@/server/data/last-chance";
import { listRegions } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const TITLE = {
  is: "Síðasti séns: sýningar og viðburðir sem ljúka fljótlega",
  en: "Last chance: exhibitions, shows and films ending soon",
};
const DESCRIPTION = {
  is: "Sýningar sem ljúka innan 7 daga, síðustu sýningar og kvikmyndir á síðustu sýningarviku. Hver færsla segir ástæðuna úr birtum gögnum. Tímabilið er 7 dagar.",
  en: "Exhibitions closing within 7 days, final showings and films in their last week. Each listing states the reason from published dates. The window is 7 days.",
};
const INTRO = {
  is: "Sýningar sem ljúka innan 7 daga, síðustu sýningar og kvikmyndir á síðustu sýningarviku.",
  en: "Exhibitions closing within 7 days, final showings and films in their last week.",
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function clockFrom(raw: Record<string, string | string[] | undefined>): { now: Date; frozenClock: boolean } {
  const clockRaw = first(raw.nu);
  const parsed = clockRaw && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(clockRaw) ? new Date(clockRaw) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) return { now: parsed, frozenClock: true };
  return { now: new Date(), frozenClock: false };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: TITLE[lang],
    description: DESCRIPTION[lang],
    alternates: alternates("/sidasti-sens", lang),
    openGraph: openGraph({ path: "/sidasti-sens", lang, title: TITLE[lang], description: DESCRIPTION[lang] }),
  };
}

async function LastChanceResults({ lang, searchParams }: { lang: Lang; searchParams: Props["searchParams"] }) {
  const en = lang === "en";
  const raw = await searchParams;
  const { now, frozenClock } = clockFrom(raw);
  const region = first(raw.svaedi) || undefined;
  const type = first(raw.tegund) as LastChanceType | undefined;
  const [all, regions] = await Promise.all([listLastChance({ now, region, frozenClock }), listRegions(lang, now)]);
  const items = type && ["syningar", "svid", "bio"].includes(type) ? all.filter((item) => item.type === type) : all;
  const types = (["syningar", "svid", "bio"] as const).filter((key) => all.some((item) => item.type === key));
  const href = (patch: { tegund?: string; svaedi?: string }) => {
    const q = new URLSearchParams();
    const nextType = patch.tegund === undefined ? type : patch.tegund;
    const nextRegion = patch.svaedi === undefined ? region : patch.svaedi;
    if (nextType) q.set("tegund", nextType);
    if (nextRegion) q.set("svaedi", nextRegion);
    const s = q.toString();
    return s ? `/sidasti-sens?${s}` : "/sidasti-sens";
  };
  const typeLabel = {
    syningar: en ? "Exhibitions" : "Sýningar",
    svid: en ? "On stage" : "Sýningar á sviði",
    bio: en ? "Film" : "Bíó",
  };
  const lead = items.find((item) => item.event.picture && !item.event.picture.fromVenue)?.event.picture ?? null;
  const leadSame = lead
    ? {
        ...lead,
        variants: lead.variants.map((variant) => ({
          ...variant,
          url: variant.url.startsWith("https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com/")
            ? `/hero-image/${variant.url.slice("https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com/".length)}`
            : variant.url,
        })),
      }
    : null;
  const lcp = leadSame ? imgAttrs(leadSame, 480) : null;
  const sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";
  if (lcp) preload(lcp.src, { as: "image", fetchPriority: "high", imageSrcSet: lcp.srcSet, imageSizes: sizes });

  return (
    <>
      {lcp ? <link rel="preload" as="image" href={lcp.src} imageSrcSet={lcp.srcSet} imageSizes={sizes} fetchPriority="high" /> : null}
      <link rel="preconnect" href="https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com" />
      {regions.length ? (
        <ChipRow label={en ? "Area" : "Svæði"}>
          <Chip href={href({ svaedi: "" })} active={!region} prefetch={false}>
            {en ? "All of Iceland" : "Allt landið"}
          </Chip>
          {regions.map((item) => (
            <Chip key={item.slug} href={href({ svaedi: item.slug })} active={region === item.slug} prefetch={false}>
              {item.name}
            </Chip>
          ))}
        </ChipRow>
      ) : null}
      {types.length ? (
        <ChipRow label={en ? "Type" : "Tegund"}>
          <Chip href={href({ tegund: "" })} active={!type} prefetch={false}>
            {en ? "All" : "Allt"}
          </Chip>
          {types.map((key) => (
            <Chip key={key} href={href({ tegund: key })} active={type === key} prefetch={false}>
              {typeLabel[key]}
            </Chip>
          ))}
        </ChipRow>
      ) : null}
      {items.length ? (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item, index) => (
            <li key={item.key} className={index > 3 ? "[content-visibility:auto] [contain-intrinsic-size:auto_18rem]" : undefined}>
              <LastChanceCard item={item} lang={lang} priority={index < 2} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8">
          <EmptyState title={en ? "Nothing ends in the next 7 days. See what is on tonight." : "Ekkert er að renna út næstu 7 daga. Skoðaðu hvað er í gangi í kvöld."}>
            <Link href="/" className="inline-flex min-h-12 min-w-12 items-center font-semibold underline underline-offset-4">
              {en ? "Tonight" : "Í kvöld"}
            </Link>
          </EmptyState>
        </div>
      )}
    </>
  );
}

export default async function LastChancePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";

  return (
    <Container className="pb-16 sm:pb-8">
      <UsageBeacon kind="last_chance_view" subject="" />
      <PageTitle lang={lang} sub={INTRO[lang]} subClassName="intro-lcp">
        {en ? "Last chance" : "Síðasti séns"}
      </PageTitle>
      <div className="mb-2">
        <ShareButton title={en ? "Last chance" : "Síðasti séns"} />
      </div>
      {/* Tall fallback keeps the footer below the fold until the listings arrive, so the intro can paint first. */}
      <Suspense fallback={<div aria-hidden className="min-h-[140vh]" />}>
        <LastChanceResults lang={lang} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
