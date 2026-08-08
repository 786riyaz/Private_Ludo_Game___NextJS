// app/api/login/route.js
import { NextResponse } from "next/server";
import { verifyUser } from "../../../config/users.js";
import { SESSION_COOKIE } from "../../../lib/auth.js";

export async function POST(req) {
  const { username, password } = await req.json();
  if (!verifyUser(username, password)) {
    return NextResponse.json({ ok: false, error: "Invalid username or password." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, username });
  res.cookies.set(SESSION_COOKIE, username, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12, // 12h — this is a private party game, not a bank
  });
  return res;
}
