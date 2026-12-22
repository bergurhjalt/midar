import { headers } from "next/headers";
import type { Metadata } from "next";
import { NotFoundPoster, notFoundTitle } from "@/components/not-found-poster";
import { toLang } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: notFoundTitle(toLang((await headers()).get("x-midar-lang"))), robots: { index: false } };
}

/** notFound() inside the [lang] tree. A not-found file gets no params, so the language comes from the proxy's x-midar-lang header. */
export default async function NotFound() {
  const lang = toLang((await headers()).get("x-midar-lang"));
  return <NotFoundPoster lang={lang} />;
}
