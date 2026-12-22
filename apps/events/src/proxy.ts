import { NextResponse, type NextRequest } from "next/server";
import { oldEnglishPath, toIcelandicPath } from "@/lib/en-path";
import { localize, type Lang } from "@/lib/i18n";
import { adminConfigured, checkBasicAuth, UNAUTHORIZED_HEADERS } from "@/server/admin/auth";
import { redirectMap } from "@/server/redirects";

/**
 * 1. HTTP basic auth in front of the admin. Server actions check again (see requireAdmin).
 * 2. Language: pages live under app/[lang]. English is served at /en/...; Icelandic paths have no
 *    prefix and are rewritten to /is/... here, so the browser never sees /is.
 * 3. Event slugs that were merged into another event answer 301 to the surviving slug.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return admin(request);

  let lang: Lang = "is";
  let rest = pathname;
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    lang = "en";
    rest = pathname.slice(3) || "/";
    if (rest === "/deit" || rest === "/date" || rest === "/hugmyndir" || rest.startsWith("/deit?") || rest.startsWith("/date?")) {
      const url = request.nextUrl.clone();
      url.pathname = "/en/ideas";
      return NextResponse.redirect(url, 308);
    }
    const old = oldEnglishPath(pathname);
    if (old) {
      const url = request.nextUrl.clone();
      url.pathname = old;
      return NextResponse.redirect(url, 308);
    }
    rest = toIcelandicPath(rest);
  } else if (pathname === "/is" || pathname.startsWith("/is/")) {
    // Already internal form (generated metadata image URLs use it); serve as is.
    return NextResponse.next();
  }

  if (lang === "is" && (rest === "/ideas" || rest.startsWith("/ideas?"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/hugmyndir";
    return NextResponse.redirect(url, 301);
  }
  if (lang === "is" && (rest === "/deit" || rest.startsWith("/deit?"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/hugmyndir";
    return NextResponse.redirect(url, 301);
  }
  if ((lang === "is" && (rest === "/skipuleggja" || rest.startsWith("/skipuleggja?"))) || (lang === "en" && (rest === "/plan" || rest.startsWith("/plan?")))) {
    const url = request.nextUrl.clone();
    url.pathname = lang === "en" ? "/en/ideas" : "/hugmyndir";
    return NextResponse.redirect(url, 301);
  }

  if (rest.startsWith("/bio/")) {
    const raw = decodeURIComponent(rest.slice("/bio/".length).split("/")[0] ?? "");
    const slug = raw.toLowerCase().replace(/[^a-z0-9ðþæöáéíóúý]+/gi, "-").replace(/^-|-$/g, "");
    if (raw && slug && raw !== slug) {
      const url = request.nextUrl.clone();
      url.pathname = localize(`/bio/${slug}`, lang);
      return NextResponse.redirect(url, 308);
    }
  }

  if (rest.startsWith("/vidburdir/")) {
    const slug = rest.slice("/vidburdir/".length).split("/")[0];
    if (slug && process.env.DATABASE_URL) {
      const to = (await redirectMap()).get(decodeURIComponent(slug));
      if (to) {
        const url = request.nextUrl.clone();
        url.pathname = localize(`/vidburdir/${to}${rest.slice(`/vidburdir/${slug}`.length)}`, lang);
        return NextResponse.redirect(url, 301);
      }
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-midar-lang", lang);
  if (lang === "en") {
    const url = request.nextUrl.clone();
    url.pathname = `/en${rest === "/" ? "" : rest}`;
    return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  }
  const url = request.nextUrl.clone();
  url.pathname = `/is${rest === "/" ? "" : rest}`;
  return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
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
