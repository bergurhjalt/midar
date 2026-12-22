import { notFound, permanentRedirect } from "next/navigation";
import { categoryDef } from "@/lib/categories";
import { localize, toLang } from "@/lib/i18n";

/** Categories moved to their own pages (/tonlist, /bio, …); the old URLs answer 308 (permanentRedirect). */
export default async function CategoryRedirect({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { slug, lang: l } = await params;
  const def = categoryDef(slug);
  if (!def) notFound();
  permanentRedirect(localize(def.path, toLang(l)));
}
