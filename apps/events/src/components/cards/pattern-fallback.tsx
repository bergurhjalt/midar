import { inkFor } from "@/lib/categories";
import { cn } from "../ui";

/** Designed fallback when no licensed photo exists. No title, no wordmark. */
export function PatternFallback({ category, className }: { category: string | null | undefined; className?: string }) {
  const ink = inkFor(category);
  return (
    <div aria-hidden className={cn("absolute inset-0 overflow-hidden", className)} style={{ background: ink }}>
      <svg className="absolute inset-0 h-full w-full opacity-90" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice">
        <circle cx="250" cy="36" r="78" fill="rgba(255,255,255,0.14)" />
        <circle cx="48" cy="190" r="64" fill="rgba(22,19,15,0.16)" />
        <path d="M0 150 C70 110, 130 190, 210 140 S 320 90, 320 160 L320 240 L0 240 Z" fill="rgba(244,239,230,0.18)" />
        <path d="M20 40 H120" stroke="rgba(255,255,255,0.45)" strokeWidth="6" />
        <path d="M20 58 H86" stroke="rgba(255,255,255,0.28)" strokeWidth="6" />
      </svg>
    </div>
  );
}
