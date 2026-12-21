"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg px-4 py-16 text-center">
      <p className="text-lg font-semibold">Ekki tókst að sækja sýningarnar.</p>
      <p className="mt-2 text-sm text-ink-2">The showtimes could not be loaded.</p>
      <button type="button" onClick={reset} className="mt-4 inline-flex h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper">
        Reyna aftur
      </button>
    </div>
  );
}
