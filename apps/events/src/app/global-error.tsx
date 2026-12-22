"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import "./globals.css";

/**
 * Last resort when the root layout itself fails. It replaces the whole document, so it brings its own
 * html and body, reads the language from the address and keeps to plain links.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [lang, setLang] = useState<"is" | "en">("is");
  useEffect(() => {
    if (/^\/en(\/|$)/.test(window.location.pathname)) setLang("en");
    console.error(error);
  }, [error]);
  const s = t(lang).serverError;
  return (
    <html lang={lang}>
      <body>
        <main id="efni" style={{ maxWidth: "28rem", margin: "4rem auto", padding: "0 1.5rem" }}>
          <h1 className="plakat text-4xl">{s.title}</h1>
          <p className="mt-4">{s.sub}</p>
          <p className="mt-6" style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <button type="button" onClick={reset} className="underline">
              {s.retry}
            </button>
            <a href={lang === "en" ? "/en" : "/"} className="underline">
              {s.home}
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
