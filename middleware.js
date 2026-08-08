// middleware.js
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "./lib/auth.js";

export function middleware(req) {
  const user = req.cookies.get(SESSION_COOKIE)?.value;
  if (!user) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/room/:path*", "/game/:path*"],
};
