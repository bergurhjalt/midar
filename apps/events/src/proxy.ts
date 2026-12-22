import { NextResponse, type NextRequest } from "next/server";
import { toIcelandicPath } from "@/lib/en-path";
import { localize, type Lang } from "@/lib/i18n";
import { legacyRedirect } from "@/lib/legacy-redirect";
import { SAVED_FLAG_COOKIE, SAVED_FLAG_MAX_AGE } from "@/lib/saved-flag";
import { DEVICE_COOKIE } from "@/lib/site";
import { adminConfigured, checkBasicAuth, UNAUTHORIZED_HEADERS } from "@/server/admin/auth";
import { redirectMap } from "@/server/redirects";

/**
 * 1. HTTP basic auth in front of the admin. Server actions check again (see requireAdmin).
 * 2. Old URLs answer 308 in one hop (legacyRedirect: moved pages, old English slugs, film keys with spaces).
 * 3. Language: pages live under app/[lang]. English is served at /en/...; Icelandic paths have no
 *    prefix and are rewritten to /is/... here, so the browser never sees /is.
 * 4. Event slugs that were merged into another event answer 308 to the surviving slug.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return admin(request);
  if (pathname === "/is" || pathname.startsWith("/is/")) {
    // Already internal form (generated metadata image URLs use it); serve as is.
    return NextResponse.next();
  }

  const moved = legacyRedirect(pathname);
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved;
    return NextResponse.redirect(url, 308);
  }

  let lang: Lang = "is";
  let rest = pathname;
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    lang = "en";
    rest = toIcelandicPath(pathname.slice(3) || "/");
  }

  if (rest.startsWith("/vidburdir/")) {
    const slug = rest.slice("/vidburdir/".length).split("/")[0];
    if (slug && process.env.DATABASE_URL) {
      let key: string | null;
      try {
        key = decodeURIComponent(slug);
      } catch {
        key = null;
      }
      const to = key ? (await redirectMap()).get(key) : undefined;
      if (to) {
        const url = request.nextUrl.clone();
        url.pathname = localize(`/vidburdir/${to}${rest.slice(`/vidburdir/${slug}`.length)}`, lang);
        return NextResponse.redirect(url, 308);
      }
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-midar-lang", lang);
  if (lang === "en") {
    const url = request.nextUrl.clone();
    url.pathname = `/en${rest === "/" ? "" : rest}`;
    return flagSaved(request, NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
  }
  const url = request.nextUrl.clone();
  url.pathname = `/is${rest === "/" ? "" : rest}`;
  return flagSaved(request, NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
}

/** A device that saved before the midar_saved flag existed gets it once, so its hearts still load. */
function flagSaved(request: NextRequest, res: NextResponse): NextResponse {
  if (request.cookies.has(DEVICE_COOKIE) && !request.cookies.has(SAVED_FLAG_COOKIE)) {
    res.cookies.set(SAVED_FLAG_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: SAVED_FLAG_MAX_AGE, secure: process.env.NODE_ENV === "production" });
  }
  return res;
}

function admin(request: NextRequest) {
  if (!adminConfigured()) {
    return new NextResponse("Stjórnborðið er ekki stillt: ADMIN_USER og ADMIN_PASSWORD vantar í .env.", {
      status: 503,
      headers: { "cache-control": "no-store" },
    });
  }
  if (checkBasicAuth(request.headers.get("authorization"))) {
    const res = NextResponse.next();
    res.headers.set("x-robots-tag", "noindex, nofollow");
    return res;
  }
  return new NextResponse("Innskráning nauðsynleg.", { status: 401, headers: UNAUTHORIZED_HEADERS });
}

export const config = {
  // Everything except API routes, calendar feeds, Next internals, root metadata images and files with an extension.
  matcher: ["/((?!api/|_next/|dagatal/|opengraph-image|twitter-image|apple-icon|icon|maplibre-worker|.*\\.[A-Za-z0-9]+$).*)"],
};
