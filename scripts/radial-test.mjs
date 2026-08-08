import { io } from "socket.io-client";
const BASE = "http://localhost:3311";
async function login(username, password) {
  const res = await fetch(`${BASE}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
  const cookie = res.headers.get("set-cookie");
  const data = await res.json();
  if (!data.ok) throw new Error("login failed");
  return cookie.split(";")[0];
}
function connect(cookie) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { path: "/socket.io", extraHeaders: { Cookie: cookie }, transports: ["websocket"] });
    let s = null;
    socket.on("connect_error", reject);
    socket.on("state", (g) => { s = g; });
    socket.on("connect", () => resolve({ socket, get state() { return s; } }));
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const hostCookie = await login("host", "admin123");
  const host = await connect(hostCookie);
  await wait(200);
  host.socket.emit("host:updateSettings", { playerCount: 8 });
  await wait(150);
  console.log("8p layout:", host.state.layout.mode, host.state.layout.colors, "ringLen:", host.state.layout.ringLen);
  const colors = host.state.layout.colors;
  colors.forEach((c) => host.socket.emit("host:assignPlayer", { targetUsername: "host", addColor: c }));
  await wait(100);
  // host now owns all colors (invalid setup for real play but fine to test engine/geometry only)
  console.log("host colors after assign-all attempt (only last one keeps, since single-color-per-color-unique dedups):", host.state.players[0].colors);
  process.exit(0);
}
main().catch((e) => { console.error("RADIAL TEST FAILED:", e); process.exit(1); });
