// Post-build guard: a production build must not have localhost baked into its prerendered pages
// (canonical, og:url, og:image, sitemap, JSON-LD). Runs after `next build`. Off Vercel production
// (and without MIDAR_PRODUCTION_BUILD=1) it only warns, so local builds with a localhost SITE_URL pass.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../.next/server/app", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const production = process.env.VERCEL_ENV === "production" || process.env.MIDAR_PRODUCTION_BUILD === "1";
const NEEDLE = /https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/;
const hits = [];

function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|rsc|body|meta|xml|txt)$/.test(name)) {
      const m = NEEDLE.exec(readFileSync(p, "utf8"));
      if (m) hits.push(`${p.slice(root.length + 1)}: ${m[0]}`);
    }
  }
}

walk(root);
if (hits.length === 0) {
  console.log("check-build: no localhost URLs in prerendered output");
} else if (production) {
  console.error(`check-build: production build emits localhost URLs in ${hits.length} file(s):\n  ${hits.slice(0, 10).join("\n  ")}`);
  console.error("Set SITE_URL to the public origin (or let it fall back to VERCEL_PROJECT_PRODUCTION_URL).");
  process.exit(1);
} else {
  console.warn(`check-build: ${hits.length} prerendered file(s) mention localhost (fine for a local build; a production build would fail).`);
}
