import { Archivo, Instrument_Sans, Instrument_Serif } from "next/font/google";

// Plakat type (DESIGN.md §1): Archivo on the width axis for posters, Instrument Sans for text,
// Instrument Serif italic for dates and accents. latin-ext covers Icelandic and Polish letters.
// Faces use font-display: swap and are not preloaded, so the LCP image is not sharing the first download window.
const display = Archivo({
  subsets: ["latin", "latin-ext"],
  variable: "--ff-display",
  display: "swap",
  weight: "variable",
  axes: ["wdth"],
  preload: false,
});
const text = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--ff-text", display: "swap", weight: "variable", preload: false });
const serif = Instrument_Serif({ subsets: ["latin", "latin-ext"], variable: "--ff-serif", display: "swap", weight: "400", style: "italic", preload: false });

export const fontClassName = `${display.variable} ${text.variable} ${serif.variable}`;
