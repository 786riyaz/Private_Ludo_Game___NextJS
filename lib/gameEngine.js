// ============================================================================
// Server-authoritative Ludo engine. Pure functions + constants only — no
// React, no I/O — so the exact same module runs on the Socket.IO server
// (source of truth) and in the browser (for pixel-perfect rendering).
//
// Positions use one universal convention regardless of player count:
//   -1                    token sitting in base (not yet out)
//    0 .. ringLen-2       token is somewhere on the shared ring
//    ringLen-1 .. ringLen+4   token is in its own 6-cell home stretch
//    ringLen+5            token has finished
// Every color's ring has exactly 13 cells (matching classic Ludo), so
// ringLen = 13 * armCount. This keeps gameplay feel identical to classic
// Ludo no matter how many arms the generated board has.
// ============================================================================

export const CELL = 40;

// ---------------------------------------------------------------------------
// 1) SQUARE (classic) board — used for 2, 3, 4 players. Cross-shaped 15x15
//    grid, geometry is fixed/classic so it matches traditional Ludo exactly.
// ---------------------------------------------------------------------------
export const SQUARE_PATH = [
[6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
[5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
[0, 7],
[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
[6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
[7, 14],
[8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
[9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
[14, 7],
[14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
[8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
[7, 0],
[6, 0],
];
export const SQUARE_ARM_INDEX = { red: 0, green: 1, yellow: 2, blue: 3 };
export const SQUARE_HOME_COLS = {
red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
};
export const SQUARE_QUAD = {
red: { r: 0, c: 0 },
green: { r: 0, c: 9 },
yellow: { r: 9, c: 9 },
blue: { r: 9, c: 0 },
};
export const SQUARE_BASE_SLOTS = [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]];

function squareColorsForCount(n) {
if (n === 2) return ["red", "yellow"]; // diagonal opposite
if (n === 3) return ["red", "green", "yellow"];
return ["red", "green", "yellow", "blue"];
}

// ---------------------------------------------------------------------------
// 2) RADIAL (dynamic) board — generated procedurally for 5, 6, 7, 8 players.
//    N arms spaced evenly around a hub. Nothing here is hardcoded per-N: the
//    positions of every ring cell, home column and base slot are computed
//    from `n` at call time.
// ---------------------------------------------------------------------------
export const RADIAL_COLOR_ORDER = ["red", "green", "orange", "blue", "yellow", "purple", "teal", "pink"];

function radialColorsForCount(n) {
return RADIAL_COLOR_ORDER.slice(0, n);
}

const RING_CELLS_PER_ARM = 13;
const RING_GAP_DEG = 10; // small seam between one arm's path and the next

export function radialGeometry(n, cellSize = CELL) {
const colors = radialColorsForCount(n);
const ringLen = RING_CELLS_PER_ARM * n;
const armAngle = (armIdx) => (armIdx * 360) / n; // degrees, 0 = north, clockwise
const spread = 360 / n - RING_GAP_DEG; // degrees of arc this arm's ring segment spans

const toXY = (angleDeg, r) => {
const a = ((angleDeg - 90) * Math.PI) / 180;
return { x: r * Math.cos(a), y: r * Math.sin(a) };
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// Radii, smallest to largest. "Home" (the finish target) is the hub at
// the very center — same as the little colored triangle in the middle of
// a classic square board. A token's home *stretch* is therefore a lane
// leading INWARD from the ring toward the hub, not outward toward the
// player's own base. These are deliberately NOT scaled by n: the whole
// board's footprint stays the same size regardless of player count, so
// a token is just as easy to tap on an 8-player board as a 5-player one
// — only the path cells themselves get a little denser, which is fine
// since players tap tokens, never bare path cells.
const rHub = cellSize * 1.4;
const rTrough = cellSize * 2.6;  // the path's low point, at the seam between two houses
const rPeak = cellSize * 5.3;    // the path's high point, right at each house's own corner
const homeOuter = rPeak;                  // aligns with the path's radius at this arm's own spoke
const homeInner = rHub + cellSize * 0.35; // home column cell nearest the hub (about to finish)
const wedgeApex = rPeak - cellSize * 0.3; // sits just inside the path's peak — zero visible gap
const rBase = wedgeApex + cellSize * 4.0;  // outer, WIDE edge of the base wedge (the rim)
const baseSlotRadius = rBase - cellSize * 2.7;
const ringBandWidth = cellSize * 1.25;

// Each arm's 13 path cells trace a real corner, not a smooth curve: a
// LONG straight run outward (parallel to that arm's own boundary, like
// a real board's lane), a short cut across the very tip where it meets
// the house's point, then a long straight run back down the other
// boundary — exactly like a real board bends sharply at a corner
// instead of tapering the whole way there. Cells are placed by actual
// distance along this 4-segment line, so spacing stays even throughout.
const rNear = rPeak - cellSize * 0.45; // where the long straight run ends and the corner-cut begins
const armSpine = (armIdx) => {
const a = armAngle(armIdx);
const aL = a - spread / 2, aR = a + spread / 2;
const P0 = toXY(aL, rTrough);
const P1 = toXY(aL, rNear);
const P2 = toXY(a, rPeak);
const P3 = toXY(aR, rNear);
const P4 = toXY(aR, rTrough);
return { P0, P1, P2, P3, P4, len01: dist(P0, P1), len12: dist(P1, P2), len23: dist(P2, P3), len34: dist(P3, P4) };
};
const ringCellPixel = (globalIdx) => {
const arm = Math.floor(globalIdx / RING_CELLS_PER_ARM);
const local = globalIdx % RING_CELLS_PER_ARM;
const { P0, P1, P2, P3, P4, len01, len12, len23, len34 } = armSpine(arm);
const total = len01 + len12 + len23 + len34;
const target = (local / (RING_CELLS_PER_ARM - 1)) * total;
let acc = 0;
if (target <= acc + len01) return lerpPt(P0, P1, len01 ? (target - acc) / len01 : 0);
acc += len01;
if (target <= acc + len12) return lerpPt(P1, P2, len12 ? (target - acc) / len12 : 0);
acc += len12;
if (target <= acc + len23) return lerpPt(P2, P3, len23 ? (target - acc) / len23 : 0);
acc += len23;
return lerpPt(P3, P4, len34 ? (target - acc) / len34 : 0);
};
// Cell size is solved (not guessed) from the tightest gap that actually
// occurs on this exact path shape — found by directly checking every
// adjacent pair of cells rather than approximating it, since the corner
// creates a shortcut chord that's shorter than any straight segment on
// its own.
const ringCellGap = 1.18; // >1 leaves a visible seam between adjacent cells
let minAdjacent = Infinity;
for (let g = 0; g < ringLen; g++) {
const p0 = ringCellPixel(g);
const p1 = ringCellPixel((g + 1) % ringLen);
minAdjacent = Math.min(minAdjacent, dist(p0, p1));
}
const ringCellSize = Math.min(cellSize * 0.45, minAdjacent / (ringCellGap * 1.08));

const homeCellPixel = (colorIdx, k) => {
const a = armAngle(colorIdx);
const r = homeOuter + (Math.min(k, 5) / 5) * (homeInner - homeOuter);
return toXY(a, r);
};
const basePixel = (colorIdx, tokenIdx) => {
const a = armAngle(colorIdx);
const spreadAtRim = 360 / n - 12;
// Same 2x2 layout convention as the classic board's four base slots.
const angOffsets = [-1, 1, -1, 1];
const radOffsets = [-1, -1, 1, 1];
const angJitter = Math.min(spreadAtRim * 0.17, 9);
const radJitter = cellSize * 0.5;
return toXY(a + angOffsets[tokenIdx] * angJitter, baseSlotRadius + radOffsets[tokenIdx] * radJitter);
};
// Wide at the rim (rBase), narrowing to a point where it meets the ring
// (wedgeApex) — a proper pie-slice base, not a spike pointing outward.
const armTrianglePoints = (colorIdx) => {
const a = armAngle(colorIdx);
const spread = 360 / n;
const p1 = toXY(a - spread / 2, rBase);
const p2 = toXY(a + spread / 2, rBase);
const p3 = toXY(a, wedgeApex);
return [p1, p2, p3];
};
const baseBoxPixel = (colorIdx) => toXY(armAngle(colorIdx), baseSlotRadius);
// Sits INSIDE the wedge, just inboard of the rim — not past the board's
// outer edge (that previously placed the label on the dark background
// in dark text, making it invisible).
const labelPixel = (colorIdx) => toXY(armAngle(colorIdx), rBase - cellSize * 0.6);


const safe = new Set();
for (let i = 0; i < n; i++) {
safe.add(i * RING_CELLS_PER_ARM);
safe.add(i * RING_CELLS_PER_ARM + 8);
}

return {
mode: "radial",
n, colors, ringLen, rHub, rTrough, rPeak, ringBandWidth, ringCellSize, wedgeApex, rBase, baseSlotRadius, cellSize,
armAngle, ringCellPixel, homeCellPixel, basePixel, armTrianglePoints, baseBoxPixel, labelPixel,
safe,
};
}

// ---------------------------------------------------------------------------
// 3) Unified layout resolver
// ---------------------------------------------------------------------------
export function getColorsForCount(n) {
return n <= 4 ? squareColorsForCount(n) : radialColorsForCount(n);
}

export function buildLayout(playerCount, colorOverride) {
const n = Math.max(2, Math.min(8, playerCount || 4));
if (n <= 4) {
const colors = colorOverride && colorOverride.length ? colorOverride : squareColorsForCount(n);
const ringLen = 52;
const startOffset = {};
colors.forEach((c) => { startOffset[c] = SQUARE_ARM_INDEX[c] * 13; });
const safe = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
return { mode: "square", n, colors, ringLen, startOffset, safe };
}
const colors = colorOverride && colorOverride.length ? colorOverride : radialColorsForCount(n);
const ringLen = RING_CELLS_PER_ARM * n;
const startOffset = {};
colors.forEach((c, i) => { startOffset[c] = i * RING_CELLS_PER_ARM; });
const geo = radialGeometry(n);
return { mode: "radial", n, colors, ringLen, startOffset, safe: geo.safe, geo };
}

// ---------------------------------------------------------------------------
// 4) Game-state helpers
// ---------------------------------------------------------------------------
export const DEFAULT_SETTINGS = {
playerCount: 4,
mode: "classic",            // "classic" | "quick"
teamMode: "individual",     // "individual" | "2teams" | "3teams" | "4teams" | "custom"
turnTimerSec: 0,             // 0 = off
safeZones: true,
extraTurnOnSix: true,
threeSixRule: false,
exactFinish: true,
blockades: false,
friendlyCapture: false,   // when in a team mode, can teammates capture each other?
autoMove: true,
sound: true,
animationSpeed: "normal",
};

export function emptyTokens(colors, mode) {
const t = {};
colors.forEach((c) => {
t[c] = mode === "quick" ? [0, -1, -1, -1] : [-1, -1, -1, -1];
});
return t;
}

export function createGame(settings) {
const s = { ...DEFAULT_SETTINGS, ...settings };
const layout = buildLayout(s.playerCount, s.colorOrder);
return {
status: "configuring", // configuring -> playing -> finished
settings: s,
layout: { mode: layout.mode, n: layout.n, colors: layout.colors, ringLen: layout.ringLen, startOffset: layout.startOffset },
players: [],            // { id, username, seat, colors:[...], team, isLocal, connected, socketId }
tokens: emptyTokens(layout.colors, s.mode),
turn: {
order: layout.colors.slice(),
colorIndex: 0,
consecutiveSixes: 0,
rolled: null,
movable: [],
awaitingMove: false,
seq: 0, // bumped on every roll; lets deferred timers detect staleness
},
chat: [],
reactions: [],
winners: [],
winningTeam: null,
lastCapture: null,
createdAt: Date.now(),
};
}

export function currentColor(game) {
return game.turn.order[game.turn.colorIndex];
}

export function globalRingIndex(game, color, pos) {
const off = game.layout.startOffset[color];
return (off + pos) % game.layout.ringLen;
}

export function isSafeCell(game, globalIdx) {
if (!game.settings.safeZones) return false;
// safe cells recompute the same way buildLayout does
const ringLen = game.layout.ringLen;
const armLen = 13;
const local = globalIdx % armLen;
return local === 0 || local === 8;
}

export function rollDiceValue() {
return 1 + Math.floor(Math.random() * 6);
}

// Which of this color's tokens can legally move with the given roll?
export function computeMovable(game, color, roll) {
const ringLen = game.layout.ringLen;
const homeStart = ringLen - 1;
const finished = ringLen + 5;
const tokens = game.tokens[color];
const movable = [];
tokens.forEach((pos, idx) => {
if (pos === finished) return; // already home
if (pos === -1) {
if (roll === 6) movable.push(idx);
return;
}
const next = pos + roll;
if (next > finished) return; // overshoot past finish
if (game.settings.exactFinish && next > finished) return;
if (game.settings.blockades) {
// can't land on / pass through a cell fully blocked by two-or-more
// enemy tokens stacked together (classic blockade rule), checked at
// landing cell only for simplicity + speed. Teammates never blockade
// each other — a shared team should be able to move freely past its
// own stacked tokens.
const movingTeam = teamOf(game, color);
if (next <= homeStart - 1) {
const g = globalRingIndex(game, color, next);
const blocked = Object.entries(game.tokens).some(([c, arr]) => {
if (c === color) return false;
if (movingTeam != null && teamOf(game, c) === movingTeam) return false;
const count = arr.filter((p) => p >= 0 && p <= homeStart - 1 && globalRingIndex(game, c, p) === g).length;
return count >= 2;
});
if (blocked) return;
}
}
movable.push(idx);
});
return movable;
}

// True when every currently-movable token would produce the exact same
// outcome — either they're all still sitting in base (any one exiting is
// identical) or they're all stacked on the same board cell. In either
// case asking the player to pick is pointless, so autoMove can resolve
// it without waiting for a click.
export function allMovesEquivalent(game, color, movable) {
if (movable.length <= 1) return true;
const positions = movable.map((idx) => game.tokens[color][idx]);
if (positions.every((p) => p === -1)) return true;
return positions.every((p) => p === positions[0]);
}

// Apply a move for tokenIdx of `color` using the already-rolled value.
// Returns { tokens, captured: [{color, idx}], finished:boolean, extraTurn:boolean }
export function applyMove(game, color, tokenIdx, roll) {
const ringLen = game.layout.ringLen;
const homeStart = ringLen - 1;
const finished = ringLen + 5;
const tokens = JSON.parse(JSON.stringify(game.tokens));
const pos = tokens[color][tokenIdx];
// Defensive bounds-check (belt & suspenders on top of computeMovable's
// filtering): never let a token's position exceed `finished`, and never
// move a token that's already finished. Protects against any caller bug
// or duplicate/racing move application ever corrupting position state.
if (pos === finished) return { tokens, captured: [], justFinished: false };
let next = pos === -1 ? 0 : pos + roll;
if (next > finished) next = finished;
tokens[color][tokenIdx] = next;

const captured = [];
if (next <= homeStart - 1) {
const g = globalRingIndex(game, color, next);
const landedSafe = isSafeCell(game, g);
if (!landedSafe) {
const movingTeam = teamOf(game, color);
const isTeammate = (c) => movingTeam != null && c !== color && teamOf(game, c) === movingTeam;

// snapshot of who's on this cell right now — `tokens[color][tokenIdx]`
// above already reflects the mover's own arrival, so it's counted.
const cellCounts = {};
Object.entries(tokens).forEach(([c, arr]) => {
const n = arr.filter((p) => p >= 0 && p <= homeStart - 1 && globalRingIndex(game, c, p) === g).length;
if (n > 0) cellCounts[c] = n;
});
const myTeamCount = Object.entries(cellCounts).reduce((s, [c, n]) => s + (c === color || isTeammate(c) ? n : 0), 0);

const captureColor = (c) => {
tokens[c].forEach((p, i) => {
if (p >= 0 && p <= homeStart - 1 && globalRingIndex(game, c, p) === g) {
tokens[c][i] = -1;
captured.push({ color: c, idx: i, from: p });
}
});
};

// Rivals, grouped by team (or by their own color when there's no
// team). A stack only falls when the arriving side's headcount on
// this cell meets or beats it — this applies whether or not teams
// are in play, so a lone token can never wipe out a same-color
// blockade of 2+ just by landing next to it; it takes a matching
// or larger stack of your own to actually dislodge one. The mover
// that just landed always survives its own capturing move — only
// tokens that were already sitting there get sent home. The plain
// classic case (1 lone enemy) still resolves as an instant capture,
// since 1 vs 1 already satisfies "meets or beats".
const rivalGroups = new Map();
Object.entries(cellCounts).forEach(([c, n]) => {
if (c === color || isTeammate(c)) return;
const t = teamOf(game, c);
const key = t != null ? `team:${t}` : `solo:${c}`;
if (!rivalGroups.has(key)) rivalGroups.set(key, { colors: [], count: 0 });
const grp = rivalGroups.get(key);
grp.colors.push(c);
grp.count += n;
});
rivalGroups.forEach((grp) => {
if (myTeamCount >= grp.count) grp.colors.forEach(captureColor);
});

// Teammates are governed purely by the Friendly Capture toggle, not
// by headcount — unchanged from before.
if (game.settings.friendlyCapture) {
Object.keys(cellCounts).forEach((c) => { if (isTeammate(c)) captureColor(c); });
}
}
}

const justFinished = next === finished;
return { tokens, captured, justFinished };
}

export function colorHasWon(tokens, color, ringLen) {
const finished = ringLen + 5;
return tokens[color].every((p) => p === finished);
}

export function teamOf(game, color) {
const p = game.players.find((pl) => pl.colors.includes(color));
return p ? p.team : null;
}

// A team wins once every color belonging to it has finished — not the
// whole board. Only relevant when teamMode isn't "individual".
export function teamHasWon(game) {
if (game.settings.teamMode === "individual") return null;
const teams = new Map();
game.layout.colors.forEach((c) => {
const t = teamOf(game, c);
if (!t) return;
if (!teams.has(t)) teams.set(t, []);
teams.get(t).push(c);
});
for (const [team, colors] of teams) {
if (colors.length && colors.every((c) => colorHasWon(game.tokens, c, game.layout.ringLen))) return team;
}
return null;
}

// Advances turn.turn.colorIndex to the next color still in play. In team
// mode, once a color finishes, its turn slot doesn't just vanish from the
// rotation — it's handed to a still-playing teammate, so that teammate
// gets an extra roll in place of the finished one (in addition to their
// own normal turn later in the rotation).
export function nextColorIndex(game, fromIdx) {
const order = game.turn.order;
const ringLen = game.layout.ringLen;
for (let step = 1; step <= order.length; step++) {
const idx = (fromIdx + step) % order.length;
const c = order[idx];
if (!colorHasWon(game.tokens, c, ringLen)) return idx;
const t = teamOf(game, c);
if (t != null) {
const mateIdx = order.findIndex((c2) => c2 !== c && teamOf(game, c2) === t && !colorHasWon(game.tokens, c2, ringLen));
if (mateIdx !== -1) return mateIdx;
}
}
return fromIdx;
}
