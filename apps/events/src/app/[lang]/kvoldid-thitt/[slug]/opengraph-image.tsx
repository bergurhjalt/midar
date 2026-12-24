import { ImageResponse } from "next/og";
import { OG, ogFontOptions } from "@/lib/og-font";
import { SITE_NAME } from "@/lib/site";
import { formatDay, formatTime } from "@/lib/time";
import { toLang } from "@/lib/i18n";
import { loadEveningPlan } from "@/server/evening-plan";
import { say } from "@/lib/say";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateImageMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = toLang((await params).lang);
  return [{ id: "plan", alt: say(lang, "Kvöldið þitt á miðar", "Your evening on midar"), size, contentType }];
}

export default async function EveningOgImage({ params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const loaded = await loadEveningPlan(slug, {});
  const heading = say(lang, "Kvöldið þitt", "Your evening");
  const steps = [say(lang, "Kvöldverður á undan", "Dinner before"), say(lang, "Viðburðurinn", "The event"), say(lang, "Eftir á", "After")];
  const title = loaded.plan.kind === "plan" ? loaded.plan.event.title : SITE_NAME;
  const when =
    loaded.plan.kind === "plan"
      ? `${formatDay(loaded.plan.showing.start, lang)} ${formatTime(loaded.plan.showing.start, lang)}`
      : "";
  const { fonts, fontFamily } = await ogFontOptions();

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: OG.paper, color: OG.ink, fontFamily, padding: 64, flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 800, letterSpacing: -1 }}>
          {SITE_NAME}
          <span style={{ color: OG.red }}>.</span>
        </div>
        <div style={{ marginTop: 24, fontSize: 64, fontWeight: 800, letterSpacing: -2, color: OG.red }}>{heading}</div>
        <div style={{ marginTop: 20, fontSize: 40, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
        {when ? <div style={{ marginTop: 12, fontSize: 28, color: OG.ink2 }}>{when}</div> : null}
        <div style={{ marginTop: 36, display: "flex", gap: 24 }}>
          {steps.map((step) => (
            <div key={step} style={{ display: "flex", padding: "12px 18px", border: `2px solid ${OG.ink}`, fontSize: 24, fontWeight: 700 }}>
              {step}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
