import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#c2321b" }}>
        <div
          style={{
            width: 112,
            height: 72,
            borderRadius: 12,
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#c2321b",
            fontSize: 56,
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          m.
        </div>
      </div>
    ),
    size,
  );
}
