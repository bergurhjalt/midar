import type { Metadata } from "next";
import { EveningPlanView } from "../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: true } };

type Props = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Query variants of a plan. The public URL stays `/kvoldid-thitt/<slug>?matur=…`; the proxy rewrites here. */
export default async function EveningPlanSwapPage({ params, searchParams }: Props) {
  const { slug, lang } = await params;
  const raw = await searchParams;
  return <EveningPlanView slug={slug} lang={lang} raw={raw} />;
}
