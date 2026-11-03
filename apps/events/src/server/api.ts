import "server-only";
import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";

/** Public, read-only data: CDN-cacheable for a minute, served stale while revalidating. */
export const PUBLIC_CACHE = "public, s-maxage=60, stale-while-revalidate=300";
export const NO_STORE = "no-store";

type OkInit = { meta?: Record<string, unknown>; status?: number; cache?: string };

export function ok<T>(data: T, init: OkInit = {}) {
  return NextResponse.json(init.meta ? { data, meta: init.meta } : { data }, {
    status: init.status ?? 200,
    headers: { "cache-control": init.cache ?? NO_STORE },
  });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json(
    { error: details === undefined ? { code, message } : { code, message, details } },
    { status, headers: { "cache-control": NO_STORE } },
  );
}

type Parsed<T> = { ok: true; value: T } | { ok: false; response: NextResponse };

export function parseQuery<T extends ZodType>(schema: T, url: string): Parsed<z.output<T>> {
  const r = schema.safeParse(Object.fromEntries(new URL(url).searchParams));
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, response: fail(400, "invalid_query", "Ógild fyrirspurn.", z.treeifyError(r.error)) };
}

export async function parseBody<T extends ZodType>(schema: T, request: Request): Promise<Parsed<z.output<T>>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, response: fail(400, "invalid_json", "Meginmál þarf að vera JSON.") };
  }
  const r = schema.safeParse(json);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, response: fail(400, "invalid_body", "Ógilt meginmál.", z.treeifyError(r.error)) };
}

export const noContent = () => new Response(null, { status: 204, headers: { "cache-control": NO_STORE } });
