"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "./lang";

export function ShareButton({ title, text }: { title: string; text?: string }) {
  const [copied, setCopied] = useState(false);
  const s = t(useLang());

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // Cancelled or unsupported payload: fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(s.copyLink, url);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex h-11 items-center gap-2 rounded-sm border border-line-strong bg-paper-2 px-5 text-sm font-semibold hover:bg-paper-3"
    >
      <Share2 aria-hidden className="size-4" />
      <span aria-live="polite">{copied ? s.linkCopied : s.share}</span>
    </button>
  );
}
