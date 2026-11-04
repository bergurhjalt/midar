import { NextResponse, type NextRequest } from "next/server";
import { adminConfigured, checkBasicAuth, UNAUTHORIZED_HEADERS } from "@/server/admin/auth";
import { redirectMap } from "@/server/redirects";

/**
 * 1. Event slugs that were merged into another event answer 301 to the surviving slug.
 * 2. HTTP basic auth in front of the admin. Server actions check again (see requireAdmin).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/vidburdir/")) {
    const slug = pathname.slice("/vidburdir/".length).split("/")[0];
    if (slug && process.env.DATABASE_URL) {
      const to = (await redirectMap()).get(decodeURIComponent(slug));
      if (to) {
        const url = request.nextUrl.clone();
        url.pathname = `/vidburdir/${to}${pathname.slice(`/vidburdir/${slug}`.length)}`;
        return NextResponse.redirect(url, 301);
      }
    }
    return NextResponse.next();
  }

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

export const config = { matcher: ["/admin", "/admin/:path*", "/vidburdir/:slug", "/vidburdir/:slug/:path*"] };
