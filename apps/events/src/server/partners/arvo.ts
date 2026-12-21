/**
 * ARVO booking partner. Public discovery on 21 December 2026 found no OpenAPI document and no MCP
 * server, and robots.txt disallows /api/. This module never calls arvo.is. It only reports whether
 * a documented base URL and key have been provided at runtime.
 */
export type ArvoStatus = {
  configured: boolean;
  reason: "missing-env" | "no-public-endpoint" | "ready";
};

export function arvoStatus(env: Record<string, string | undefined> = process.env): ArvoStatus {
  const key = env.ARVO_API_KEY?.trim();
  const base = env.ARVO_API_BASE?.trim();
  if (!key || !base) return { configured: false, reason: "missing-env" };
  // A base URL alone is not enough: no public endpoint was documented on the survey date.
  // When Bergur receives the contract, this is the only place that should start calling it.
  return { configured: true, reason: "no-public-endpoint" };
}

/** Search is unavailable until a documented public endpoint exists. Never invents listings. */
export async function searchArvo(): Promise<[]> {
  return [];
}
