import { ImageResponse } from "next/og";
import { OG, ogFontOptions } from "@/lib/og-font";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INKS = ["#e8472b", "#7d3fc9", "#243a9e", "#1f8a4c", "#f0b429", "#2f9df2", "#139a8c", "#d43692", "#e0732a", "#4a5fe3", "#ff4f7a", "#b8932f"];

export default async function OpengraphImage() {
  const { fonts, fontFamily } = await ogFontOptions();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: OG.paper, color: OG.ink, fontFamily, position: "relative" }}>
        {/* A wall of small posters in the category inks. */}
        <div style={{ position: "absolute", top: 0, right: 0, width: 520, height: 630, display: "flex", flexWrap: "wrap", alignContent: "flex-start", padding: 48, gap: 16 }}>
          {INKS.map((c, i) => (
            <div key={c} style={{ width: 128, height: 170, background: c, borderRadius: 8, transform: `rotate(${(i % 3) - 1}deg)`, boxShadow: `4px 4px 0 0 ${OG.line}` }} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 72, width: 680 }}>
          <div style={{ display: "flex", fontSize: 148, fontWeight: 800, letterSpacing: -6, lineHeight: 1 }}>
            {SITE_NAME}
            <span style={{ color: OG.red }}>.</span>
          </div>
          <div style={{ marginTop: 24, fontSize: 40, color: OG.ink2, lineHeight: 1.15 }}>{SITE_TAGLINE}</div>
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
