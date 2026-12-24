import { EveningPlanView, generateMetadata as planMetadata } from "../page";

export const dynamic = "force-dynamic";

export const generateMetadata = planMetadata;

type Props = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Query variants of a plan. The public URL stays `/kvoldid-thitt/<slug>?matur=…`; the proxy rewrites here. */
export default async function EveningPlanSwapPage({ params, searchParams }: Props) {
  const { slug, lang } = await params;
  const raw = await searchParams;
  return <EveningPlanView slug={slug} lang={lang} raw={raw} />;
}
