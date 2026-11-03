import { NextResponse, type NextRequest } from "next/server";
import { adminConfigured, checkBasicAuth, UNAUTHORIZED_HEADERS } from "@/server/admin/auth";

/** HTTP basic auth in front of the admin. Server actions check again (see requireAdmin). */
export function proxy(request: NextRequest) {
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

export const config = { matcher: ["/admin", "/admin/:path*"] };
