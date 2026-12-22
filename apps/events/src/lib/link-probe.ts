/** One answer from an outside link. status 0: no answer in time or a network error. */
export type LinkProbe = { status: number; ok: boolean };

export const PROBE_TIMEOUT_MS = 8000;

/**
 * Checks an outside URL with HEAD, each request capped at 8 s. A CDN that refuses HEAD (405, 501) is
 * asked again with a one-byte ranged GET, and the body is never read. ok means 2xx or 3xx.
 */
export async function probeLink(url: string, opts: { redirect?: RequestRedirect; fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<LinkProbe> {
  const fetcher = opts.fetcher ?? fetch;
  const base = { redirect: opts.redirect ?? "follow", headers: { "user-agent": "midar-quality/1.0" } } satisfies RequestInit;
  const ask = async (init: RequestInit): Promise<number> => {
    try {
      const res = await fetcher(url, { ...base, ...init, headers: { ...base.headers, ...(init.headers as Record<string, string> | undefined) }, signal: AbortSignal.timeout(opts.timeoutMs ?? PROBE_TIMEOUT_MS) });
      await res.body?.cancel().catch(() => {});
      return res.status;
    } catch {
      return 0;
    }
  };
  let status = await ask({ method: "HEAD" });
  if (status === 405 || status === 501) status = await ask({ method: "GET", headers: { range: "bytes=0-0" } });
  return { status, ok: status >= 200 && status < 400 };
}

/** Only a clear "gone" counts as dead; a timeout, a block (403, 429) or a server error may pass. */
export const isGone = (probe: LinkProbe) => probe.status === 404 || probe.status === 410;
