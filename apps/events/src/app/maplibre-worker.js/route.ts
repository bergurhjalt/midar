import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

/**
 * MapLibre spawns its worker from a URL it derives at runtime, which the bundler does not emit.
 * This serves the package's own worker build, so it always matches the installed version.
 * map-view.tsx calls setWorkerUrl("/maplibre-worker.js?v=<version>").
 */
function workerPath(): string {
  const req = createRequire(path.join(process.cwd(), "package.json"));
  return path.join(path.dirname(req.resolve("maplibre-gl/package.json")), "dist", "maplibre-gl-worker.mjs");
}

export async function GET() {
  let body: string;
  try {
    body = await readFile(workerPath(), "utf8");
  } catch {
    return new Response("maplibre-gl worker not found", { status: 404, headers: { "cache-control": "no-store" } });
  }
  return new Response(body, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
