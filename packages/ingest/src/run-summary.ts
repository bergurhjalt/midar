/**
 * The last line of `pnpm ingest -- all`: how many sources ran, which failed and why (each reason
 * cut to one short clause), and which were left out as disabled. One line so a log tail shows it.
 */
export function summaryLine(ran: number, failures: { source: string; error: string }[], disabled: string[] = []): string {
  const ok = ran - failures.length;
  const reason = (e: string) => {
    const one = e.replace(/\s+/g, " ").trim();
    return one.length > 90 ? `${one.slice(0, 89)}…` : one;
  };
  const parts = [`ingest all: ${ok} of ${ran} source(s) ok`];
  parts.push(failures.length ? `failed: ${failures.map((f) => `${f.source} (${reason(f.error)})`).join(", ")}` : "none failed");
  if (disabled.length) parts.push(`disabled: ${disabled.join(", ")}`);
  return parts.join("; ");
}
