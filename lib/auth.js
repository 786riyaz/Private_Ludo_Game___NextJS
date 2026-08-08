// lib/auth.js
export const SESSION_COOKIE = "ludo_user";

export function parseCookies(cookieHeader = "") {
  const out = {};
  cookieHeader.split(";").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = decodeURIComponent(pair.slice(idx + 1).trim());
    if (k) out[k] = v;
  });
  return out;
}

export function usernameFromCookieHeader(cookieHeader) {
  const cookies = parseCookies(cookieHeader || "");
  return cookies[SESSION_COOKIE] || null;
}
