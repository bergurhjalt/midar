/**
 * Display font for generated Open Graph images: Archivo at its widest, heaviest setting, the
 * site's plakat face (DESIGN.md §1). next/og ships only a regular-weight fallback, so the font is
 * fetched once per server from Google Fonts. Any failure degrades to the built-in font rather than
 * breaking the image.
 */
const CSS_URL = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,800&display=swap";

// A legacy user agent makes Google return TTF or WOFF 1, both of which satori can parse (it cannot read woff2).
const LEGACY_UA = "Mozilla/5.0 (Windows NT 6.1; WOW64; rv:35.0) Gecko/20100101 Firefox/35.0";

/** Each Google request gets this long; a slow answer must not hold up an OG image. */
const FETCH_TIMEOUT_MS = 5000;

let cached: Promise<ArrayBuffer | null> | undefined;

/** Fetches the font once per server. A failure is not remembered, so the next image tries again. */
export function ogDisplayFont(fetcher: typeof fetch = fetch): Promise<ArrayBuffer | null> {
  cached ??= (async () => {
    try {
      const css = await fetcher(CSS_URL, { headers: { "user-agent": LEGACY_UA }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }).then((r) => (r.ok ? r.text() : ""));
      const url = /src: url\(([^)]+\.(?:ttf|otf|woff))\)/.exec(css)?.[1];
      if (!url) throw new Error("no font url in the stylesheet");
      const res = await fetcher(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`font fetch ${res.status}`);
      return await res.arrayBuffer();
    } catch {
      cached = undefined;
      return null;
    }
  })();
  return cached;
}

type FontOptions = {
  fonts?: { name: string; data: ArrayBuffer; weight: 800; style: "normal" }[];
  fontFamily?: string;
};

/** Spread `fonts` into the ImageResponse options. An empty `fonts` array would disable the built-in font, so nothing is passed on failure. */
export async function ogFontOptions(): Promise<FontOptions> {
  const data = await ogDisplayFont();
  return data ? { fonts: [{ name: "Archivo", data, weight: 800, style: "normal" }], fontFamily: "Archivo" } : {};
}

/** The paper palette for OG images (light), matching globals.css. */
export const OG = { paper: "#f4efe6", ink: "#16130f", ink2: "#55504a", red: "#d8321f", line: "rgba(22,19,15,0.14)" };
