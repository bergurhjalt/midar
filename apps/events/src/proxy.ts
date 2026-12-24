import { NextResponse, type NextRequest } from "next/server";
import { categoryDef } from "@/lib/categories";
import { toIcelandicPath } from "@/lib/en-path";
import { localize, type Lang } from "@/lib/i18n";
import { legacyRedirect } from "@/lib/legacy-redirect";
import { SAVED_FLAG_COOKIE, SAVED_FLAG_MAX_AGE } from "@/lib/saved-flag";
import { DEVICE_COOKIE } from "@/lib/site";
import { adminConfigured, checkBasicAuth, UNAUTHORIZED_HEADERS } from "@/server/admin/auth";
import { slugExists, type SlugKind } from "@/server/known-slugs";
import { redirectMap, resolveRedirect } from "@/server/redirects";

/** Detail routes whose slug lives in the database or a shipped snapshot, checked here so an unknown one is a real 404. */
const SLUG_ROUTES: Record<string, SlugKind> = { vidburdir: "event", stadir: "venue", hatidir: "festival", bio: "film", "vid-forum": "plan" };
/** Metadata images Next generates under the internal /is prefix; everything else at /is is a copy of a public page. */
const GENERATED = /\/(opengraph-image|twitter-image|icon|apple-icon)(\/|$|-)/;

/**
 * 1. HTTP basic auth in front of the admin. Server actions check again (see requireAdmin).
 * 2. Old URLs answer 308 in one hop (legacyRedirect: moved pages, old English slugs, film keys with spaces).
 * 3. Language: pages live under app/[lang]. English is served at /en/...; Icelandic paths have no
 *    prefix and are rewritten to /is/... here, so the browser never sees /is.
 * 4. Event slugs that were merged into another event answer 308 to the surviving slug.
 * 5. A detail slug that has no page is rewritten to a path with no route, which answers a real 404.
 *    The page itself cannot: (sections)/loading.tsx starts streaming, and a streamed page has
 *    already sent 200 by the time it calls notFound().
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return admin(request);
  if (pathname === "/is" || pathname.startsWith("/is/")) {
    // Generated metadata image URLs use the internal form; serve them as is.
    if (GENERATED.test(pathname)) return NextResponse.next();
    // Anything else is a duplicate of the unprefixed page: send it there for good.
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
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

  // Old category URLs: a real 308 here, since the page can only send a streamed meta refresh.
  const category = /^\/flokkar\/([^/]+)\/?$/.exec(rest);
  if (category) {
    const def = categoryDef(category[1]);
    if (def) {
      const url = request.nextUrl.clone();
      url.pathname = localize(def.path, lang);
      return NextResponse.redirect(url, 308);
    }
  }
  const gone = await gonePlace(rest);
  if (gone) {
    // A rewrite that only sets status 410 is replaced on Vercel by "The deployment has been removed".
    // Fetch the designed page and return that HTML with status 410 and noindex.
    const pageUrl = request.nextUrl.clone();
    pageUrl.pathname = lang === "en" ? "/en/horfinn" : "/horfinn";
    pageUrl.search = "";
    const page = await fetch(pageUrl, { headers: { cookie: request.headers.get("cookie") ?? "", "x-midar-lang": lang } });
    const html = await page.text();
    return new NextResponse(html, {
      status: 410,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex, nofollow",
        "cache-control": "no-store",
      },
    });
  }
  const missing = Boolean(category) || (await unknownSlug(rest));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-midar-lang", lang);
  requestHeaders.set("x-midar-path", rest);
  if (missing) {
    // No route matches this path, so Next renders the not-found page with status 404.
    const url = request.nextUrl.clone();
    url.pathname = `/${lang}/_ekki-til`;
    return flagSaved(request, NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
  }
  const planQuery = /^\/kvoldid-thitt\/([^/]+)\/?$/.exec(rest);
  const swapped = Boolean(planQuery && ["matur", "eftir", "syning", "byrjar", "dagur"].some((key) => request.nextUrl.searchParams.has(key)));
  const planPath = swapped && planQuery ? `/kvoldid-thitt/${planQuery[1]}/breyting` : rest;
  if (lang === "en") {
    const url = request.nextUrl.clone();
    url.pathname = `/en${planPath === "/" ? "" : planPath}`;
    return flagSaved(request, NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
  }
  const url = request.nextUrl.clone();
  url.pathname = `/is${planPath === "/" ? "" : planPath}`;
  return flagSaved(request, NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
}

/** A device that saved before the midar_saved flag existed gets it once, so its hearts still load. */
function flagSaved(request: NextRequest, res: NextResponse): NextResponse {
  if (request.cookies.has(DEVICE_COOKIE) && !request.cookies.has(SAVED_FLAG_COOKIE)) {
    res.cookies.set(SAVED_FLAG_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: SAVED_FLAG_MAX_AGE, secure: process.env.NODE_ENV === "production" });
  }
  return res;
}

/** A restaurant or stay whose published URL is outside Iceland. */
async function gonePlace(rest: string): Promise<boolean> {
  const m = /^\/(matur-og-drykkur|gisting)\/([^/]+)\/?$/.exec(rest);
  if (!m) return false;
  let slug: string;
  try {
    slug = decodeURIComponent(m[2]!);
  } catch {
    return false;
  }
  if (m[1] === "matur-og-drykkur") return (await import("@/lib/restaurant-slug")).restaurantGone(slug);
  return (await import("@/lib/stay-slug")).stayGone(slug);
}

/** True only when the path is a database detail page whose slug surely has no page. */
async function unknownSlug(rest: string): Promise<boolean> {
  const m = /^\/([a-z-]+)\/([^/]+)\/?$/.exec(rest);
  if (!m) return false;
  let slug: string;
  try {
    slug = decodeURIComponent(m[2]!);
  } catch {
    return true;
  }
  // Shipped snapshots: loaded only when one of these paths is asked for.
  if (m[1] === "matur-og-drykkur") {
    const slugs = await import("@/lib/restaurant-slug");
    if (slugs.restaurantGone(slug)) return false;
    return !slugs.restaurantBySlug(slug);
  }
  if (m[1] === "gisting") {
    const slugs = await import("@/lib/stay-slug");
    if (slugs.stayGone(slug)) return false;
    return !slugs.stayBySlug(slug);
  }
  const kind = SLUG_ROUTES[m[1]!];
  if (!kind || !process.env.DATABASE_URL) return false;
  if ((await slugExists(kind, slug)) !== false) return false;
  // Merged in the last minute, before redirectMap refreshed: the page sends the 308 itself.
  if (kind === "event") return !(await resolveRedirect(slug).catch(() => "unknown"));
  return true;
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
