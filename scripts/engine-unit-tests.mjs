// scripts/engine-unit-tests.mjs
// Pure, deterministic tests against lib/gameEngine.js + lib/boardGeometry.js
// directly — no server/socket involved, so these are fast and not subject
// to dice-roll luck. Run with: node scripts/engine-unit-tests.mjs
import { createGame, applyMove, buildLayout } from "../lib/gameEngine.js";
import { buildCaptureWaypoints } from "../lib/boardGeometry.js";

let failures = 0;
function check(label, cond) {
  if (cond) console.log("✓", label);
  else { console.error("✗", label); failures++; }
}

// 1) A landed-on token gets captured, and the server reports exactly where
//    it was (`from`) so the client can animate it walking back home.
{
  const game = createGame({ playerCount: 2, mode: "classic", safeZones: false });
  game.tokens.red[0] = 5;
  game.tokens.yellow[0] = 36; // sits at the same global ring cell red will land on
  const result = applyMove(game, "red", 0, 5);
  check("capture occurs when landing on an unprotected opponent", result.captured.length === 1);
  check("captured entry reports the correct pre-capture `from` position", result.captured[0]?.from === 36);
  check("captured token is sent back to base (-1)", result.tokens.yellow[0] === -1);
}

// 2) Landing on a safe cell never captures.
{
  const game = createGame({ playerCount: 2, mode: "classic", safeZones: true });
  game.tokens.red[0] = 3;
  game.tokens.yellow[0] = (8 - 26 + 52) % 52; // same global safe cell (arm offset 8)
  const result = applyMove(game, "red", 0, 5);
  check("no capture happens on a safe cell", result.captured.length === 0);
}

// 3) A token can never end up past "finished", even defensively.
{
  const game = createGame({ playerCount: 2, mode: "classic" });
  game.tokens.red[0] = 56; // one step from finished (57)
  const result = applyMove(game, "red", 0, 6); // would overshoot to 62 if unclamped
  check("applyMove clamps overshoot to `finished` instead of exceeding it", result.tokens.red[0] === game.layout.ringLen + 5);
}

// 4) Reverse-path waypoints for the capture animation are well-formed for
//    both board modes.
for (const n of [2, 4, 6, 8]) {
  const layout = buildLayout(n);
  const color = layout.colors[layout.colors.length - 1];
  const colorIdx = layout.colors.length - 1;
  const wps = buildCaptureWaypoints(layout, color, colorIdx, 0, 20);
  const finite = wps.every((w) => Number.isFinite(w.x) && Number.isFinite(w.y));
  check(`[n=${n}, ${layout.mode}] capture waypoints are all finite pixel coords`, finite);
  check(`[n=${n}, ${layout.mode}] capture waypoints end at base`, wps[wps.length - 1].pos === -1);
  check(`[n=${n}, ${layout.mode}] capture waypoints are capped for animation smoothness`, wps.length <= 16);
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log("\nAll engine unit tests passed.");
