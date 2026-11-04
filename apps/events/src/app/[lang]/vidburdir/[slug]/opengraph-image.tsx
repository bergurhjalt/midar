import { ImageResponse } from "next/og";
import { ogFontOptions } from "@/lib/og-font";
import { SITE_NAME } from "@/lib/site";
import { formatWhen } from "@/lib/time";
import { getEventBySlug } from "@/server/data/events";

export const alt = "Viðburður á miðar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function EventOgImage({ params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang } = await params;
  const ev = await getEventBySlug(slug);
  const title = ev ? (lang === "en" && ev.event.titleEn ? ev.event.titleEn : ev.event.title) : SITE_NAME;
  const next = ev?.occurrences[0];
  const meta = ev ? [next ? formatWhen(next.startsAt) : null, ev.venue?.isPlaceholder ? ev.venue.address : ev.venue?.name, ev.venue?.city].filter(Boolean).join(" · ") : "";
  const image = ev?.event.imageUrl;
  const { fonts, fontFamily } = await ogFontOptions();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#15120e",
          color: "#f4f0e9",
          fontFamily,
        }}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img>
          <img src={image} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        ) : null}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage: "linear-gradient(180deg, rgba(21,18,14,0.15) 0%, rgba(21,18,14,0.55) 45%, rgba(21,18,14,0.92) 100%)",
          }}
        />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 64 }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>
            {SITE_NAME}
            <span style={{ color: "#ff6a4a" }}>.</span>
          </div>
          <div
            style={{
              marginTop: 20,
              fontSize: title.length > 40 ? 60 : 76,
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1.05,
              display: "-webkit-box",
              overflow: "hidden",
            }}
          >
            {title}
          </div>
          {meta ? <div style={{ marginTop: 20, fontSize: 36, color: "#ffb4a3" }}>{meta}</div> : null}
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
