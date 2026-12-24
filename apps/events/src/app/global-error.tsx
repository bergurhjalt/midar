"use client";

import { useEffect, useSyncExternalStore } from "react";
import "./globals.css";
import { forLang } from "@/lib/say";

// Its own strings (same text as serverError in lib/i18n.ts): Next loads this file on every page, so
// importing the dictionary here would ship all of it to every visitor.
const COPY = {
  is: { title: "Eitthvað fór úrskeiðis", sub: "Síðan opnaðist ekki í þetta sinn. Reyndu aftur eftir smástund.", retry: "Reyna aftur", home: "Á forsíðu" },
  en: { title: "Something went wrong", sub: "The page did not open this time. Try again in a moment.", retry: "Try again", home: "Home" },
  de: { title: "Etwas ist schiefgelaufen", sub: "Die Seite ließ sich diesmal nicht öffnen. Versuchen Sie es gleich noch einmal.", retry: "Erneut versuchen", home: "Zur Startseite" },
  fr: { title: "Un problème est survenu", sub: "La page ne s'est pas ouverte cette fois. Réessayez dans un instant.", retry: "Réessayer", home: "Accueil" },
  es: { title: "Algo salió mal", sub: "La página no se abrió esta vez. Inténtalo de nuevo en un momento.", retry: "Reintentar", home: "Inicio" },
  it: { title: "Qualcosa è andato storto", sub: "La pagina non si è aperta questa volta. Riprova tra poco.", retry: "Riprova", home: "Home" },
  pl: { title: "Coś poszło nie tak", sub: "Strona tym razem się nie otworzyła. Spróbuj ponownie za chwilę.", retry: "Spróbuj ponownie", home: "Strona główna" },
  zh: { title: "出了点问题", sub: "这一页这次没有打开。请稍后再试。", retry: "重试", home: "首页" },
  ja: { title: "問題が起きました", sub: "今回はページを開けませんでした。しばらくしてからもう一度お試しください。", retry: "再試行", home: "ホーム" },
};
const noSubscribe = () => () => {};

/**
 * Last resort when the root layout itself fails. It replaces the whole document, so it brings its own
 * html and body, reads the language from the address and keeps to plain links.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = useSyncExternalStore(noSubscribe, () => {
    const first = window.location.pathname.split("/")[1] ?? "";
    return (["en", "de", "fr", "es", "it", "pl", "zh", "ja"] as const).includes(first as "en") ? (first as "en" | "de" | "fr" | "es" | "it" | "pl" | "zh" | "ja") : "is";
  }, () => "is" as const);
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
            <a href={lang === "is" ? "/" : `/${lang}`} className="underline">
              {s.home}
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
