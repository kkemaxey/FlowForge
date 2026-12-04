import { NextResponse, type NextRequest } from "next/server";

import { parseRole, ROLE_COOKIE } from "@/lib/mockRole";

export function proxy(request: NextRequest) {
  if (parseRole(request.cookies.get(ROLE_COOKIE)?.value) !== "admin") {
    return NextResponse.redirect(new URL("/403", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/admin/:path*",
};
