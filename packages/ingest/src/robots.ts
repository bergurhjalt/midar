/**
 * Minimal robots.txt parser with Google-style longest-match semantics.
 * Supports `*` and `$` in paths, per-group Crawl-delay, and falls back to the `*` group.
 */
export type RobotsRules = {
  /** Rules for the group that applies to us (our UA token, else `*`). */
  allow: string[];
  disallow: string[];
  crawlDelaySeconds: number | null;
  sitemaps: string[];
  /** True when there was no robots.txt or it was empty: everything is allowed. */
  empty: boolean;
};

type Group = { agents: string[]; allow: string[]; disallow: string[]; crawlDelay: number | null };

export function parseRobots(text: string, ourAgent: string): RobotsRules {
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === "sitemap") {
      sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], allow: [], disallow: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow") current.allow.push(value);
    else if (key === "disallow") current.disallow.push(value);
    else if (key === "crawl-delay") {
      const n = Number.parseFloat(value);
      if (Number.isFinite(n)) current.crawlDelay = n;
    }
  }
  const token = ourAgent.toLowerCase().split("/")[0]!;
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && token.includes(a))) ?? groups.find((g) => g.agents.includes("*"));
  if (!mine) return { allow: [], disallow: [], crawlDelaySeconds: null, sitemaps, empty: groups.length === 0 };
  return { allow: mine.allow, disallow: mine.disallow.filter((d) => d !== ""), crawlDelaySeconds: mine.crawlDelay, sitemaps, empty: false };
}

function patternToRegex(pattern: string): RegExp {
  let re = "^";
  for (const ch of pattern) {
    if (ch === "*") re += ".*";
    else if (ch === "$") re += "$";
    else re += ch.replace(/[.+?^{}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(re);
}

/** Longest matching rule wins; on a tie, allow wins. */
export function isAllowed(rules: RobotsRules, pathWithQuery: string): boolean {
  if (rules.empty) return true;
  let best: { len: number; allow: boolean } | null = null;
  const consider = (patterns: string[], allow: boolean) => {
    for (const p of patterns) {
      if (!p) continue;
      if (patternToRegex(p).test(pathWithQuery)) {
        const len = p.replace(/\$$/, "").length;
        if (!best || len > best.len || (len === best.len && allow)) best = { len, allow };
      }
    }
  };
  consider(rules.disallow, false);
  consider(rules.allow, true);
  return best === null ? true : (best as { allow: boolean }).allow;
}
