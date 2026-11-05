const UA = "midar-ingest/0.1 (+https://midar-taupe.vercel.app; Icelandic event aggregator)";
const get = async (u) => { const r = await fetch(u, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(25000) }); return { status: r.status, text: await r.text() }; };
for (const u of [
  "https://www.ksi.is/leikir-og-urslit/felagslid/?category=Fullor%C3%B0nir&month=10&year=2026&toggle=results",
  "https://www.ksi.is/leikir-og-urslit/felagslid/?category=Fullor%C3%B0nir&month=10&year=2026&toggle=results&page=2",
  "https://www.ksi.is/leikir-og-urslit/landslid/?month=10&year=2026&toggle=results",
]) {
  const r = await get(u);
  const t = r.text.replace(/<svg[\s\S]*?<\/svg>/g, "");
  const cards = t.split('<div class="grid grid-cols-[70%_auto]').length - 1;
  const whens = [...t.matchAll(/<span class="body-5">([^<]+)<\/span>/g)].map((m) => m[1].trim()).slice(0, 3);
  const scores = [...t.matchAll(/<span class="body-4 whitespace-nowrap">([^<]*)<\/span>/g)].map((m) => m[1].trim()).slice(0, 6);
  const comps = [...t.matchAll(/href="\/oll-mot\/mot\?id=\d+"[^>]*>\s*<span[^>]*>([^<]*)<\/span>/g)].map((m) => m[1].trim()).slice(0, 4);
  const next = /page=(\d+)/.exec(t.slice(t.lastIndexOf("page=") - 50)) ? "has page links" : "no page links";
  console.log(u, r.status, cards, "cards\n  whens:", whens, "\n  scores:", scores, "\n  comps:", comps, "\n ", next);
  await new Promise((s) => setTimeout(s, 1500));
}
