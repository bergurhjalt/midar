import { ImageResponse } from "next/og";
import { ogFontOptions } from "@/lib/og-font";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { fonts, fontFamily } = await ogFontOptions();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          padding: 72,
          background: "linear-gradient(135deg, #15120e 0%, #2a1711 60%, #c2321b 140%)",
          color: "#f4f0e9",
          fontFamily,
        }}
      >
        <div style={{ display: "flex", fontSize: 128, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>
          {SITE_NAME}
          <span style={{ color: "#ff6a4a" }}>.</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 44, color: "#d9d2c7" }}>{SITE_TAGLINE}</div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
