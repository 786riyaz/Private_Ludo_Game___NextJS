import { io } from "socket.io-client";
const BASE = "http://localhost:3311";
async function login(username, password) {
  const res = await fetch(`${BASE}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
  const cookie = res.headers.get("set-cookie");
  const data = await res.json();
  return cookie.split(";")[0];
}
function connect(cookie) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { path: "/socket.io", extraHeaders: { Cookie: cookie }, transports: ["websocket"] });
    let s = null;
    const waiters = [];
    socket.on("connect_error", reject);
    socket.on("state", (g) => { s = g; waiters.splice(0).forEach((w) => w(g)); });
    socket.on("connect", () => resolve({
      socket,
      get state() { return s; },
      waitFor(pred, timeoutMs = 5000) {
        return new Promise((res2, rej2) => {
          if (s && pred(s)) return res2(s);
          const timer = setTimeout(() => rej2(new Error("waitFor timeout")), timeoutMs);
          waiters.push((g) => { if (pred(g)) { clearTimeout(timer); res2(g); } else { waiters.push(arguments.callee); } });
        });
      },
    }));
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const hostCookie = await login("host", "admin123");
  const p1Cookie = await login("riyaz", "123456");
  const host = await connect(hostCookie);
  const p1 = await connect(p1Cookie);
  await wait(200);
  host.socket.emit("host:updateSettings", { playerCount: 2, mode: "quick" });
  await wait(100);
  host.socket.emit("host:assignPlayer", { targetUsername: "host", addColor: "red" });
  host.socket.emit("host:assignPlayer", { targetUsername: "riyaz", addColor: "yellow" });
  await wait(150);
  host.socket.emit("host:start");
  await wait(200);
  console.log("started. tokens:", host.state.tokens, "mode:", host.state.settings.mode);

  let rounds = 0;
  const MAX = 3000;
  while (host.state.status === "playing" && rounds < MAX) {
    const cur = host.state;
    const color = cur.turn.order[cur.turn.colorIndex];
    const actor = color === "red" ? host : p1;
    const beforeIdx = cur.turn.colorIndex;
    const beforeRollNull = cur.turn.rolled === null;
    if (!beforeRollNull) { await wait(5); rounds++; continue; }
    actor.socket.emit("game:rollDice");
    // wait until either rolled becomes non-null (roll landed) or turn already advanced
    try {
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("roll ack timeout")), 2000);
        const check = () => {
          if (host.state.turn.rolled !== null || host.state.turn.colorIndex !== beforeIdx) { clearTimeout(t); resolve(); }
          else setTimeout(check, 10);
        };
        check();
      });
    } catch (e) { console.log("STALL at round", rounds, JSON.stringify(host.state.turn)); throw e; }

    if (host.state.turn.rolled !== null && host.state.turn.movable.length > 0) {
      actor.socket.emit("game:moveToken", { tokenIdx: host.state.turn.movable[0] });
    }
    // wait for turn to actually resolve (rolled back to null OR game finished)
    try {
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("resolve timeout")), 2000);
        const check = () => {
          if (host.state.turn.rolled === null || host.state.status === "finished") { clearTimeout(t); resolve(); }
          else setTimeout(check, 10);
        };
        check();
      });
    } catch (e) { console.log("STALL2 at round", rounds, JSON.stringify(host.state.turn)); throw e; }
    rounds++;
    if (rounds % 100 === 0) console.log(rounds, JSON.stringify(host.state.tokens));
  }
  console.log("FINAL rounds:", rounds, "status:", host.state.status, "winners:", host.state.winners, "tokens:", JSON.stringify(host.state.tokens));
  process.exit(host.state.status === "finished" ? 0 : 1);
}
main().catch((e) => { console.error("FAILED:", e); process.exit(1); });
