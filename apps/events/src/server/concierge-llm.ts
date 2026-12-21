import type { ConciergePick } from "@/lib/concierge";
import type { Lang } from "@/lib/i18n";

export type ConciergeMode = { mode: "rules" } | { mode: "openai"; key: string; base: string; model: string };

/** Unset provider, an unknown provider, or a missing key keeps the rule-based planner. */
export function conciergeMode(env: Record<string, string | undefined> = process.env): ConciergeMode {
  const provider = env.CONCIERGE_LLM_PROVIDER?.trim().toLowerCase();
  if (provider !== "openai") return { mode: "rules" };
  const key = env.CONCIERGE_LLM_API_KEY?.trim() || env.OPENAI_API_KEY?.trim();
  if (!key) return { mode: "rules" };
  return {
    mode: "openai",
    key,
    base: (env.CONCIERGE_LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
    model: env.CONCIERGE_LLM_MODEL?.trim() || "gpt-4o-mini",
  };
}

/** Keep a model sentence only when every quoted or listed title is one the search returned. */
export function groundedIntro(text: string, picks: ConciergePick[]): string | null {
  const intro = text.replace(/\s+/g, " ").trim();
  if (!intro || intro.length > 400) return null;
  if (/https?:\/\//i.test(intro)) return null;
  const allowed = picks.map((pick) => pick.title.toLowerCase());
  const quoted = [...intro.matchAll(/[«"“](.+?)[»"”]/g)].map((match) => match[1]!.toLowerCase());
  if (quoted.some((title) => !allowed.some((known) => known.includes(title) || title.includes(known)))) return null;
  return intro;
}

export async function writeConciergeIntro(message: string, picks: ConciergePick[], lang: Lang, env: Record<string, string | undefined> = process.env): Promise<string | null> {
  const mode = conciergeMode(env);
  if (mode.mode !== "openai" || picks.length === 0) return null;
  const facts = picks.map((pick) => ({ title: pick.title, when: pick.when, place: pick.place, price: pick.price }));
  const res = await fetch(`${mode.base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${mode.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: mode.model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "Write one or two sentences that plan an evening. Use only the listings in the user message. Do not add an event, a time, a place or a price. Do not include a URL. Reply in the visitor language.",
        },
        { role: "user", content: JSON.stringify({ language: lang, message, listings: facts }) },
      ],
    }),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const text = body?.choices?.[0]?.message?.content;
  return text ? groundedIntro(text, picks) : null;
}
