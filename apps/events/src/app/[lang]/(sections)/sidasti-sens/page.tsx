import type { Metadata } from "next";
import { LastChanceCard } from "@/components/last-chance-card";
import { ChipRow } from "@/components/chip-row";
import { Link } from "@/components/lang";
import { ShareButton } from "@/components/share-button";
import { UsageBeacon } from "@/components/usage-beacon";
import { Chip, Container, EmptyState, PageTitle } from "@/components/ui";
import { toLang } from "@/lib/i18n";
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

function clockFrom(raw: Record<string, string | string[] | undefined>): Date {
  const clockRaw = first(raw.nu);
  const parsed = clockRaw && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(clockRaw) ? new Date(clockRaw) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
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

export default async function LastChancePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const raw = await searchParams;
  const now = clockFrom(raw);
  const region = first(raw.svaedi) || undefined;
  const type = first(raw.tegund) as LastChanceType | undefined;
  const [all, regions] = await Promise.all([listLastChance({ now, region }), listRegions(lang, now)]);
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

  return (
    <Container className="pb-16 sm:pb-8">
      <UsageBeacon kind="last_chance_view" subject="" />
      <PageTitle lang={lang} sub={INTRO[lang]}>
        {en ? "Last chance" : "Síðasti séns"}
      </PageTitle>
      <div className="mb-2">
        <ShareButton title={en ? "Last chance" : "Síðasti séns"} />
      </div>
      {regions.length ? (
        <ChipRow label={en ? "Area" : "Svæði"}>
          <Chip href={href({ svaedi: "" })} active={!region}>
            {en ? "All of Iceland" : "Allt landið"}
          </Chip>
          {regions.map((item) => (
            <Chip key={item.slug} href={href({ svaedi: item.slug })} active={region === item.slug}>
              {item.name}
            </Chip>
          ))}
        </ChipRow>
      ) : null}
      {types.length ? (
        <ChipRow label={en ? "Type" : "Tegund"}>
          <Chip href={href({ tegund: "" })} active={!type}>
            {en ? "All" : "Allt"}
          </Chip>
          {types.map((key) => (
            <Chip key={key} href={href({ tegund: key })} active={type === key}>
              {typeLabel[key]}
            </Chip>
          ))}
        </ChipRow>
      ) : null}
      {items.length ? (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.key}>
              <LastChanceCard item={item} lang={lang} priority={items.indexOf(item) < 2} />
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
    </Container>
  );
}
