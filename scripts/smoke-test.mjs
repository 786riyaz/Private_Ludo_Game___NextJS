// scripts/smoke-test.mjs
// End-to-end check: login -> host configures a 4-player classic game ->
// assigns colors/local guest -> starts -> plays until tokens leave base ->
// resets. Run with the server already up:
//   node server.cjs &  (or: npm run start &)
//   node scripts/smoke-test.mjs
import { io } from "socket.io-client";

const BASE = process.env.LUDO_BASE_URL || "http://localhost:3311";

async function login(username, password) {
  const res = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const cookie = res.headers.get("set-cookie");
  const data = await res.json();
  if (!data.ok) throw new Error("login failed: " + JSON.stringify(data));
  return cookie.split(";")[0];
}

function connect(cookie, label) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { path: "/socket.io", extraHeaders: { Cookie: cookie }, transports: ["websocket"] });
    let s = null;
    const waiters = [];
    socket.on("connect_error", (e) => reject(new Error(`${label} connect_error: ${e.message}`)));
    socket.on("state", (g) => { s = g; waiters.splice(0).forEach((fn) => fn(g)); });
    socket.on("host:startError", (errs) => console.log(`[${label}] startError:`, errs));
    socket.on("connect", () => resolve({
      socket, label,
      get state() { return s; },
      waitFor(pred, timeoutMs = 4000) {
        return new Promise((res2, rej2) => {
          if (s && pred(s)) return res2(s);
          const timer = setTimeout(() => rej2(new Error(`${label}: waitFor timeout`)), timeoutMs);
          const attempt = (g) => {
            if (pred(g)) { clearTimeout(timer); res2(g); }
            else waiters.push(attempt);
          };
          waiters.push(attempt);
        });
      },
    }));
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function playOneRound(host, actorsByColor) {
  const before = host.state;
  const color = before.turn.order[before.turn.colorIndex];
  const actor = actorsByColor(color);
  actor.socket.emit("game:rollDice");
  await host.waitFor((g) => g.turn.rolled !== null || g.turn.colorIndex !== before.turn.colorIndex || g.status !== "playing");
  const mid = host.state;
  if (mid.status !== "playing") return;
  if (mid.turn.rolled !== null && mid.turn.movable.length > 0) {
    actor.socket.emit("game:moveToken", { tokenIdx: mid.turn.movable[0] });
  }
  await host.waitFor((g) => g.turn.rolled === null || g.status !== "playing");
}

async function main() {
  const hostCookie = await login("host", "admin123");
  const p1Cookie = await login("riyaz", "123456");
  const p2Cookie = await login("rahul", "123456");
  console.log("✓ logins ok");

  const host = await connect(hostCookie, "host");
  const p1 = await connect(p1Cookie, "riyaz");
  const p2 = await connect(p2Cookie, "rahul");
  await wait(300);
  console.log("✓ 3 sockets connected, players:", host.state.players.map((p) => p.username));

  host.socket.emit("host:updateSettings", { playerCount: 4, teamMode: "individual", mode: "classic" });
  await host.waitFor((g) => g.layout.colors.length === 4);
  console.log("✓ layout colors:", host.state.layout.colors, "mode:", host.state.layout.mode);

  host.socket.emit("host:assignPlayer", { targetUsername: "host", addColor: "red" });
  host.socket.emit("host:assignPlayer", { targetUsername: "riyaz", addColor: "green" });
  host.socket.emit("host:assignPlayer", { targetUsername: "rahul", addColor: "yellow" });
  host.socket.emit("host:addLocalGuest", { name: "Local Guest" });
  await host.waitFor((g) => g.players.some((p) => p.isLocal));
  const guest = host.state.players.find((p) => p.isLocal);
  host.socket.emit("host:assignPlayer", { targetUsername: guest.username, addColor: "blue" });
  await wait(200);
  console.log("✓ assignments:", host.state.players.map((p) => `${p.username}:${p.colors.join(",")}`));

  host.socket.emit("host:start");
  await host.waitFor((g) => g.status === "playing");
  console.log("✓ status after start:", host.state.status, "current color:", host.state.turn.order[host.state.turn.colorIndex]);

  const actorsByColor = (color) => {
    const owner = host.state.players.find((p) => p.colors.includes(color));
    if (owner.username === "riyaz") return p1;
    if (owner.username === "rahul") return p2;
    return host; // host + host-controlled local guest
  };

  let rounds = 0;
  while (rounds < 300 && host.state.status === "playing") {
    await playOneRound(host, actorsByColor);
    rounds++;
    const anyOut = Object.values(host.state.tokens).some((arr) => arr.some((p) => p !== -1));
    if (anyOut && rounds >= 4) break; // enough real rounds to prove the loop works
  }
  const finalTokens = host.state.tokens;
  console.log(`✓ after ${rounds} rounds, tokens:`, JSON.stringify(finalTokens));
  const anyOut = Object.values(finalTokens).some((arr) => arr.some((p) => p !== -1));
  if (!anyOut) throw new Error(`no tokens left base after ${rounds} rounds — engine likely broken`);
  console.log("✓ dice/move/turn engine functioning (tokens left base)");

  host.socket.emit("host:playAgain");
  await host.waitFor((g) => g.status === "configuring");
  console.log("✓ status after playAgain:", host.state.status);

  process.exit(0);
}

main().catch((e) => { console.error("SMOKE TEST FAILED:", e); process.exit(1); });
