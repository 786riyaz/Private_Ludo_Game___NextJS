import {
CELL, SQUARE_PATH, SQUARE_HOME_COLS, SQUARE_QUAD, SQUARE_BASE_SLOTS, SQUARE_ARM_INDEX,
radialGeometry,
} from "./gameEngine.js";

export const SQUARE_BOARD_SIZE = CELL * 15;

export function squareCellPixel(r, c) {
return { x: (c + 0.5) * CELL, y: (r + 0.5) * CELL };
}

function squareTokenPoint(color, pos, ringLen) {
const homeStart = ringLen - 1;
const finished = ringLen + 5;
if (pos === -1) {
const q = SQUARE_QUAD[color];
return { kind: "base", r: 0, c: 0, x: 0, y: 0, quad: q };
}
if (pos >= homeStart && pos < finished) {
const k = pos - homeStart;
const [r, c] = SQUARE_HOME_COLS[color][k];
const p = squareCellPixel(r, c);
return { kind: "home", ...p };
}
if (pos === finished) {
const [r, c] = SQUARE_HOME_COLS[color][5];
const p = squareCellPixel(r, c);
return { kind: "finished", ...p };
}
const g = (SQUARE_ARM_INDEX[color] * 13 + pos) % 52;
const [r, c] = SQUARE_PATH[g];
const p = squareCellPixel(r, c);
return { kind: "ring", ...p };
}

function radialTokenPoint(geo, color, colorIdx, pos, ringLen) {
const homeStart = ringLen - 1;
const finished = ringLen + 5;
if (pos === -1) return { kind: "base" };
if (pos >= homeStart && pos < finished) {
const k = pos - homeStart;
const p = geo.homeCellPixel(colorIdx, k);
return { kind: "home", ...p };
}
if (pos === finished) {
const p = geo.homeCellPixel(colorIdx, 5.6);
return { kind: "finished", ...p };
}
const g = (colorIdx * 13 + pos) % geo.ringLen;
const p = geo.ringCellPixel(g);
return { kind: "ring", ...p };
}

// Groups multiple tokens that render on the exact same cell and nudges them
// apart in a tiny cluster so none are fully hidden.
function clusterOffset(i, total, spread) {
if (total <= 1) return { dx: 0, dy: 0 };
const layouts = {
2: [[-1, 0], [1, 0]],
3: [[-1, -1], [1, -1], [0, 1]],
4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
};
const arr = layouts[Math.min(total, 4)] || layouts[4];
const [ox, oy] = arr[i % arr.length];
return { dx: ox * spread, dy: oy * spread };
}

/**
* Returns a flat list of render-ready tokens:
* { color, idx, x, y, kind, isBase, basePixel? }
* for the given game + layout (mode-aware).
*/
export function buildRenderTokens(game) {
const { layout, tokens } = game;
const ringLen = layout.ringLen;
const geo = layout.mode === "radial" ? radialGeometry(layout.n) : null;

// group tokens sharing a rendered cell (excluding base, which has its own slots)
const groups = new Map();
const raw = [];
layout.colors.forEach((color, colorIdx) => {
(tokens[color] || []).forEach((pos, idx) => {
const pt = layout.mode === "square"
? squareTokenPoint(color, pos, ringLen)
: radialTokenPoint(geo, color, colorIdx, pos, ringLen);
raw.push({ color, colorIdx, idx, pos, ...pt });
});
});

raw.forEach((t) => {
if (t.kind === "base") return;
const key = `${Math.round(t.x)}:${Math.round(t.y)}`;
if (!groups.has(key)) groups.set(key, []);
groups.get(key).push(t);
});

const spread = layout.mode === "square" ? CELL * 0.19 : CELL * 0.16;
groups.forEach((arr) => {
arr.forEach((t, i) => {
const { dx, dy } = clusterOffset(i, arr.length, spread);
t.x += dx; t.y += dy;
t.stackIndex = i; t.stackTotal = arr.length;
});
});

raw.forEach((t) => {
if (t.kind === "base") {
if (layout.mode === "square") {
const q = SQUARE_QUAD[t.color];
const [r, c] = SQUARE_BASE_SLOTS[t.idx];
const p = squareCellPixel(q.r + r, q.c + c);
t.x = p.x; t.y = p.y;
} else {
const p = geo.basePixel(t.colorIdx, t.idx);
t.x = p.x; t.y = p.y;
}
}
});

return raw;
}

export function boardViewBox(layout) {
if (layout.mode === "square") return `0 0 ${SQUARE_BOARD_SIZE} ${SQUARE_BOARD_SIZE}`;
const geo = radialGeometry(layout.n);
const R = geo.rBase + CELL * 2.6;
return `${-R} ${-R} ${R * 2} ${R * 2}`;
}

// Resolves the pixel position for one specific token (color + tokenIdx) at
// an arbitrary abstract position, including base (-1) which needs the
// token's own base slot rather than a generic "kind: base" placeholder.
// Used both by buildRenderTokens indirectly and directly by the capture
// reverse-path animation, which needs to sample many intermediate
// positions that were never part of the "current" game state.
export function pointForToken(layout, color, colorIdx, tokenIdx, pos, geo) {
if (pos === -1) {
if (layout.mode === "square") {
const q = SQUARE_QUAD[color];
const [r, c] = SQUARE_BASE_SLOTS[tokenIdx];
return squareCellPixel(q.r + r, q.c + c);
}
return geo.basePixel(colorIdx, tokenIdx);
}
const pt = layout.mode === "square"
? squareTokenPoint(color, pos, layout.ringLen)
: radialTokenPoint(geo, color, colorIdx, pos, layout.ringLen);
return { x: pt.x, y: pt.y };
}

// Builds a short list of waypoints (pixel coords) tracing a captured
// token's path backward from where it was hit to its own base — used to
// animate the classic "bumped back home along the path" effect instead of
// teleporting/lerping straight across the board.
export function buildCaptureWaypoints(layout, color, colorIdx, tokenIdx, fromPos) {
const geo = layout.mode === "radial" ? radialGeometry(layout.n) : null;
// One waypoint per cell (no striding) so the reverse-run tween below has a
// dense polyline to interpolate along — this is what makes the bump-home
// animation read as a smooth run instead of a series of jumps.
const positions = [];
for (let p = fromPos; p > 0; p--) positions.push(p);
positions.push(0);
positions.push(-1);
return positions.map((p) => ({ pos: p, ...pointForToken(layout, color, colorIdx, tokenIdx, p, geo) }));
}

// Same idea, forward direction: traces every cell between a token's old
// position and its new one after a normal move, so a roll of 6 visibly
// runs along the actual path instead of cutting a straight line across
// the board between the two endpoints.
export function buildForwardWaypoints(layout, color, colorIdx, tokenIdx, fromPos, toPos) {
const geo = layout.mode === "radial" ? radialGeometry(layout.n) : null;
const start = fromPos === -1 ? 0 : fromPos + 1;
const positions = [];
for (let p = start; p <= toPos; p++) positions.push(p);
if (!positions.length) positions.push(toPos);
return positions.map((p) => ({ pos: p, ...pointForToken(layout, color, colorIdx, tokenIdx, p, geo) }));
}
