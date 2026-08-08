// app/api/state/route.js
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "../../../lib/auth.js";
import { isHost } from "../../../config/users.js";

export async function GET(req) {
  const username = req.cookies.get(SESSION_COOKIE)?.value || null;
  if (!username) return NextResponse.json({ authed: false });
  return NextResponse.json({ authed: true, username, isHost: isHost(username) });
}
