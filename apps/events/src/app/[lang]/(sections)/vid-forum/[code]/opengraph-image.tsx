import { ImageResponse } from "next/og";
import { eventTitle, t, toLang } from "@/lib/i18n";
import { largestUrl } from "@/lib/images";
import { OG, ogFontOptions } from "@/lib/og-font";
import { SITE_NAME } from "@/lib/site";
import { formatDay, formatTime } from "@/lib/time";
import { getPlan } from "@/server/data/plans";
import { say } from "@/lib/say";

export const alt = "Við förum: planið á miðar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The shared plan as a card: up to five events with day and time, on the first event's photo. */
export default async function PlanOgImage({ params }: { params: Promise<{ code: string; lang: string }> }) {
  const { code, lang: l } = await params;
  const lang = toLang(l);
  const plan = await getPlan(code);
  const items = (plan?.events ?? []).slice(0, 5);
  const image = items.map((e) => largestUrl(e.picture)).find((u): u is string => Boolean(u && u.startsWith("http")));
  const { fonts, fontFamily } = await ogFontOptions();
  const heading = plan?.title ?? t(lang).plan.title;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: OG.ink, color: OG.paper, fontFamily }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img>
          <img src={image} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        ) : null}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, backgroundImage: "linear-gradient(90deg, rgba(21,18,14,0.97) 0%, rgba(21,18,14,0.9) 60%, rgba(21,18,14,0.6) 100%)" }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, display: "flex", flexDirection: "column", padding: 64 }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 800, letterSpacing: -1 }}>
            {SITE_NAME}
            <span style={{ color: "#ff6b4f" }}>.</span>
          </div>
          <div style={{ marginTop: 18, fontSize: 68, fontWeight: 800, letterSpacing: -2, color: "#ff6b4f" }}>{heading}</div>
          <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 14 }}>
            {items.map((e) => (
              <div key={e.id} style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
                <div style={{ display: "flex", width: 300, fontSize: 28, whiteSpace: "nowrap", color: "#ffb4a3" }}>
                  {`${formatDay(e.nextStart, lang)}${e.allDay ? ` · ${say(lang, "Tími ÓSTAÐFEST", "Time TBC")}` : ` ${formatTime(e.nextStart, lang)}`}`}
                </div>
                <div style={{ display: "flex", flex: 1, fontSize: 36, fontWeight: 800, letterSpacing: -0.5, overflow: "hidden", whiteSpace: "nowrap" }}>
                  {eventTitle(e, lang).length > 38 ? `${eventTitle(e, lang).slice(0, 37)}…` : eventTitle(e, lang)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
