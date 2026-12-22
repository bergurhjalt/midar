import { ImageResponse } from "next/og";
import { OG, ogFontOptions } from "@/lib/og-font";
import { largestUrl } from "@/lib/images";
import { SITE_NAME } from "@/lib/site";
import { formatWhen } from "@/lib/time";
import { getEventBySlug } from "@/server/data/events";

export const alt = "Viðburður á miðar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INKS: Record<string, string> = { tonlist: "#e8472b", leikhus: "#7d3fc9", kvikmyndir: "#243a9e", ithrottir: "#1f8a4c", uppistand: "#f0b429", fjolskyldan: "#2f9df2", syningar: "#139a8c", naeturlif: "#d43692", "matur-og-drykkur": "#e0732a", namskeid: "#4a5fe3", hatidir: "#ff4f7a", truarlegt: "#b8932f" };

/** Poster on paper: the stored picture (or an ink block) at left, the title typeset at right. */
export default async function EventOgImage({ params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang } = await params;
  const ev = await getEventBySlug(slug);
  const title = ev ? (lang === "en" && ev.event.titleEn ? ev.event.titleEn : ev.event.title) : SITE_NAME;
  const next = ev?.occurrences[0];
  const meta = ev ? [next ? formatWhen(next.startsAt, undefined, "is", next.allDay) : null, ev.venue?.isPlaceholder ? ev.venue.address : ev.venue?.name, ev.venue?.city].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(" · ") : "";
  const image = largestUrl(ev?.picture);
  const ink = INKS[ev?.categories[0]?.slug ?? ""] ?? OG.ink2;
  const { fonts, fontFamily } = await ogFontOptions();

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: OG.paper, color: OG.ink, fontFamily, padding: 56, gap: 48 }}>
        <div style={{ width: 380, height: 518, display: "flex", flexDirection: "column", borderRadius: 8, overflow: "hidden", boxShadow: `6px 6px 0 0 ${OG.line}`, background: ink, flexShrink: 0 }}>
          <div style={{ height: 28, background: ink }} />
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img>
            <img src={image} alt="" width={380} height={490} style={{ width: 380, height: 490, objectFit: "cover" }} />
          ) : (
            <div style={{ flex: 1, display: "flex", alignItems: "flex-end", padding: 24, color: "#fff", fontSize: 44, fontWeight: 800, lineHeight: 0.95, letterSpacing: -1 }}>{title.slice(0, 60)}</div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>
            {SITE_NAME}
            <span style={{ color: OG.red }}>.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {meta ? <div style={{ fontSize: 30, color: OG.ink2, marginBottom: 16 }}>{meta}</div> : null}
            <div style={{ fontSize: title.length > 48 ? 52 : title.length > 26 ? 64 : 80, fontWeight: 800, letterSpacing: -2, lineHeight: 0.98, display: "-webkit-box", overflow: "hidden", textTransform: "uppercase" }}>{title}</div>
            <div style={{ marginTop: 28, height: 10, width: 140, background: ink }} />
          </div>
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
