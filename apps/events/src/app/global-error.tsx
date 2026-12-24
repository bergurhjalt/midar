"use client";

import { useEffect, useSyncExternalStore } from "react";
import "./globals.css";
import { forLang } from "@/lib/say";

// Its own strings (same text as serverError in lib/i18n.ts): Next loads this file on every page, so
// importing the dictionary here would ship all of it to every visitor.
const COPY = {
  is: { title: "Eitthvað fór úrskeiðis", sub: "Síðan opnaðist ekki í þetta sinn. Reyndu aftur eftir smástund.", retry: "Reyna aftur", home: "Á forsíðu" },
  en: { title: "Something went wrong", sub: "The page did not open this time. Try again in a moment.", retry: "Try again", home: "Home" },
};
const noSubscribe = () => () => {};

/**
 * Last resort when the root layout itself fails. It replaces the whole document, so it brings its own
 * html and body, reads the language from the address and keeps to plain links.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = useSyncExternalStore(noSubscribe, () => (/^\/en(\/|$)/.test(window.location.pathname) ? "en" : "is"), () => "is" as const);
  useEffect(() => {
    console.error(error);
  }, [error]);
  const s = forLang(lang, COPY);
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
