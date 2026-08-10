"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
CELL, SQUARE_PATH, SQUARE_QUAD, SQUARE_BASE_SLOTS, radialGeometry,
} from "../lib/gameEngine.js";
import { buildRenderTokens, boardViewBox, squareCellPixel, SQUARE_BOARD_SIZE, buildCaptureWaypoints, buildForwardWaypoints } from "../lib/boardGeometry.js";
import { COLOR_HEX, COLOR_LIGHT, COLOR_DARK, COLOR_NAME } from "../lib/colors.js";

const SAFE_SQUARE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function Star({ x, y, size = 8, fill = "#ffffff" }) {
const pts = [];
for (let i = 0; i < 10; i++) {
const r = i % 2 === 0 ? size : size * 0.42;
const a = (Math.PI / 5) * i - Math.PI / 2;
pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
}
return <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={fill} opacity={0.92} />;
}

function CaptureBurst({ x, y }) {
return (
<g transform={`translate(${x},${y})`} style={{ pointerEvents: "none" }}>
<circle r={4} fill="#fff">
<animate attributeName="r" values="4;28" dur="0.55s" fill="freeze" />
<animate attributeName="opacity" values="0.9;0" dur="0.55s" fill="freeze" />
</circle>
{Array.from({ length: 8 }).map((_, i) => {
const a = (Math.PI / 4) * i;
return (
<line key={i} x1={0} y1={0} x2={Math.cos(a) * 8} y2={Math.sin(a) * 8}
stroke="#ffcf4d" strokeWidth={3} strokeLinecap="round">
<animate attributeName="x2" values={`${Math.cos(a) * 8};${Math.cos(a) * 32}`} dur="0.5s" fill="freeze" />
<animate attributeName="y2" values={`${Math.sin(a) * 8};${Math.sin(a) * 32}`} dur="0.5s" fill="freeze" />
<animate attributeName="opacity" values="1;0" dur="0.5s" fill="freeze" />
</line>
);
})}
</g>
);
}

function TokenGlyph({ t, color, size, movable, onClick, speedMs, noTransition }) {
const hex = COLOR_HEX[color], light = COLOR_LIGHT[color], dark = COLOR_DARK[color];
const gid = `tok-${color}-${t.idx}`;
return (
<g
transform={`translate(${t.x},${t.y})`}
style={{
transition: noTransition ? "none" : `transform ${speedMs}ms cubic-bezier(.33,.68,.3,1)`,
cursor: movable ? "pointer" : "default",
pointerEvents: movable ? "auto" : "none",
}}
onClick={movable ? onClick : undefined}
>
{movable && (
<>
{/* soft glow underlay — reads on both light and dark cells */}
<circle r={size * 1.35} fill="#ffd766" opacity={0.22}>
<animate attributeName="r" values={`${size * 1.15};${size * 1.5};${size * 1.15}`} dur="1.3s" repeatCount="indefinite" />
</circle>
{/* dark contrast ring so the bright ring pops on any background */}
<circle r={size * 1.05} fill="none" stroke="#000" strokeOpacity={0.4} strokeWidth={size * 0.16}>
<animate attributeName="r" values={`${size * 0.95};${size * 1.2};${size * 0.95}`} dur="1.1s" repeatCount="indefinite" />
</circle>
{/* crisp bright ring */}
<circle r={size * 1.05} fill="none" stroke="#fff2c4" strokeWidth={size * 0.1}>
<animate attributeName="r" values={`${size * 0.95};${size * 1.2};${size * 0.95}`} dur="1.1s" repeatCount="indefinite" />
<animate attributeName="opacity" values="1;0.6;1" dur="1.1s" repeatCount="indefinite" />
</circle>
{/* invisible larger hit-circle — real tap target, generous for mobile */}
<circle r={size * 1.5} fill="transparent" />
</>
)}
<g className={movable ? "animate-floaty" : ""} style={{ transformOrigin: "center", pointerEvents: "none" }}>
<ellipse cx={0} cy={size * 0.62} rx={size * 0.62} ry={size * 0.2} fill="rgba(0,0,0,0.35)" />
<defs>
<radialGradient id={gid} cx="35%" cy="28%" r="75%">
<stop offset="0%" stopColor={light} />
<stop offset="100%" stopColor={hex} />
</radialGradient>
</defs>
<circle r={size * 0.62} fill={`url(#${gid})`} stroke={dark} strokeWidth={2} />
<circle r={size * 0.62} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.5} />
<circle r={size * 0.24} fill="#fff" opacity={0.9} />
<circle r={size * 0.24} fill="none" stroke={dark} strokeWidth={1.5} opacity={0.5} />
</g>
</g>
);
}

function CaptureGhost({ color, x, y, size }) {
return (
<g transform={`translate(${x},${y})`} style={{ pointerEvents: "none" }} opacity={0.96}>
<ellipse cx={0} cy={size * 0.62} rx={size * 0.55} ry={size * 0.17} fill="rgba(0,0,0,0.3)" />
<circle r={size * 0.56} fill={COLOR_LIGHT[color]} stroke={COLOR_DARK[color]} strokeWidth={2} opacity={0.92} />
<circle r={size * 0.56} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} />
</g>
);
}

// The real token's look, but driven by an external x/y every animation
// frame instead of a CSS transition — used while a token is mid-run so
// forward moves trace the actual path smoothly, same as capture ghosts.
function MovingToken({ color, x, y, size }) {
const hex = COLOR_HEX[color], light = COLOR_LIGHT[color], dark = COLOR_DARK[color];
return (
<g transform={`translate(${x},${y})`} style={{ pointerEvents: "none" }}>
<ellipse cx={0} cy={size * 0.62} rx={size * 0.62} ry={size * 0.2} fill="rgba(0,0,0,0.35)" />
<circle r={size * 0.62} fill={light} stroke={dark} strokeWidth={2} />
<circle r={size * 0.62} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.5} />
<circle r={size * 0.24} fill="#fff" opacity={0.9} />
<circle r={size * 0.24} fill="none" stroke={dark} strokeWidth={1.5} opacity={0.5} />
</g>
);
}

// easeInOutQuad — gentle accel/decel so the bump-home run doesn't feel robotic
function easeInOutQuad(t) {
return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Runs one continuous rAF tween along a dense waypoint polyline (instead of
// chaining a setTimeout per waypoint, which drifts and looks stepped).
// Calls onFrame(x,y) every frame and onDone() once the tween completes.
function tweenAlongPath(waypoints, totalMs, onFrame, onDone) {
const n = waypoints.length - 1;
const start = performance.now();
let raf;
function tick(now) {
const raw = Math.min(1, (now - start) / totalMs);
const eased = easeInOutQuad(raw);
const pos = eased * n;
const i0 = Math.floor(pos);
const i1 = Math.min(n, i0 + 1);
const frac = pos - i0;
const a = waypoints[i0], b = waypoints[i1];
onFrame(a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac);
if (raw < 1) raf = requestAnimationFrame(tick);
else onDone();
}
raf = requestAnimationFrame(tick);
return () => cancelAnimationFrame(raf);
}

function SquareBoard({ game, movable, onTokenClick, tokens, speedMs, burst, ghosts, movers }) {
const activeColors = game.layout.colors;
const activeSet = new Set(activeColors);
const cx = SQUARE_BOARD_SIZE / 2, cy = cx;

return (
<svg viewBox={boardViewBox(game.layout)} className="w-full h-full select-none block" style={{ pointerEvents: "none" }}>
<defs>
<linearGradient id="woodBg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0%" stopColor="#0f1b33" />
<stop offset="100%" stopColor="#0a1425" />
</linearGradient>
</defs>
<rect x={0} y={0} width={SQUARE_BOARD_SIZE} height={SQUARE_BOARD_SIZE} rx={26} fill="url(#woodBg)" />

{/* four quadrant bases */}
{Object.entries(SQUARE_QUAD).map(([color, q]) => {
const ox = q.c * CELL, oy = q.r * CELL;
const active = activeSet.has(color);
const gid = `base-${color}`;
return (
<g key={color} opacity={active ? 1 : 0.28}>
<defs>
<radialGradient id={gid} cx="35%" cy="30%" r="80%">
<stop offset="0%" stopColor={active ? COLOR_LIGHT[color] : "#3a4459"} />
<stop offset="100%" stopColor={active ? COLOR_HEX[color] : "#232b3d"} />
</radialGradient>
</defs>
<rect x={ox} y={oy} width={CELL * 6} height={CELL * 6} fill={`url(#${gid})`} rx={16} />
<rect x={ox + 3} y={oy + 3} width={CELL * 6 - 6} height={CELL * 6 - 6} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} rx={14} />
<rect x={ox + CELL * 0.85} y={oy + CELL * 0.85} width={CELL * 4.3} height={CELL * 4.3} fill="#fbf7ec" rx={14} style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.18))" }} />
{SQUARE_BASE_SLOTS.map(([r, c], i) => (
<circle key={i} cx={(q.c + c) * CELL} cy={(q.r + r) * CELL} r={14} fill="none" stroke={COLOR_HEX[color]} strokeWidth={2} strokeDasharray="3 4" opacity={0.3} />
))}
</g>
);
})}

{/* ring path cells */}
{SQUARE_PATH.map(([r, c], i) => {
const p = squareCellPixel(r, c);
const safe = SAFE_SQUARE.has(i);
return (
<g key={i}>
<rect x={p.x - CELL / 2 + 1.5} y={p.y - CELL / 2 + 1.5} width={CELL - 3} height={CELL - 3} rx={5} fill="#fbf7ec" stroke="#d8cfb5" strokeWidth={1} />
{safe && <Star x={p.x} y={p.y} size={8} fill="#e8c766" />}
</g>
);
})}

{/* home stretches */}
{activeColors.map((color) => {
const cols = { red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]] }[color];
return cols.map(([r, c], i) => {
const p = squareCellPixel(r, c);
return <rect key={`${color}-${i}`} x={p.x - CELL / 2 + 1.5} y={p.y - CELL / 2 + 1.5} width={CELL - 3} height={CELL - 3} fill={COLOR_HEX[color]} opacity={0.85} rx={4} />;
});
})}

{/* center hub */}
<g>
<polygon points={`${cx - CELL * 1.5},${cy - CELL * 1.5} ${cx},${cy} ${cx - CELL * 1.5},${cy + CELL * 1.5}`} fill={activeSet.has("red") ? COLOR_HEX.red : "#2b3550"} />
<polygon points={`${cx - CELL * 1.5},${cy - CELL * 1.5} ${cx},${cy} ${cx + CELL * 1.5},${cy - CELL * 1.5}`} fill={activeSet.has("green") ? COLOR_HEX.green : "#2b3550"} />
<polygon points={`${cx + CELL * 1.5},${cy - CELL * 1.5} ${cx},${cy} ${cx + CELL * 1.5},${cy + CELL * 1.5}`} fill={activeSet.has("yellow") ? COLOR_HEX.yellow : "#2b3550"} />
<polygon points={`${cx - CELL * 1.5},${cy + CELL * 1.5} ${cx},${cy} ${cx + CELL * 1.5},${cy + CELL * 1.5}`} fill={activeSet.has("blue") ? COLOR_HEX.blue : "#2b3550"} />
<circle cx={cx} cy={cy} r={7} fill="#fff" opacity={0.85} />
</g>

{burst && <CaptureBurst x={burst.x} y={burst.y} />}

{tokens.filter((t) => t.kind !== "finished").map((t) => (
<TokenGlyph
key={`${t.color}-${t.idx}`} t={t} color={t.color} size={CELL * 0.4}
movable={movable && movable.color === t.color && movable.indices.includes(t.idx)}
onClick={() => onTokenClick(t.idx)} speedMs={speedMs}
/>
))}

{ghosts.map((g) => (
<CaptureGhost key={g.id} color={g.color} x={g.x} y={g.y} size={CELL * 0.4} />
))}

{movers.map((m) => (
<MovingToken key={m.id} color={m.color} x={m.x} y={m.y} size={CELL * 0.4} />
))}
</svg>
);
}

// Same angle convention as radialGeometry's internal toXY (0 = north,
// clockwise) — kept local to the renderer since it's purely a visual
// helper for the new edge-to-edge wedge/hub/arrow shapes below and has
// no bearing on token positions (those still come from `geo` untouched).
function polar(angleDeg, r) {
const a = ((angleDeg - 90) * Math.PI) / 180;
return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

// Keeps a rim label upright/readable regardless of which side of the
// board it's on (a naive rotation would render the bottom-half labels
// upside down).
function labelAngle(a) {
const norm = ((a % 360) + 360) % 360;
return norm > 90 && norm < 270 ? a + 180 : a;
}

function RadialBoard({ game, movable, onTokenClick, tokens, speedMs, burst, ghosts, movers }) {
const geo = useMemo(() => radialGeometry(game.layout.n), [game.layout.n]);
const n = geo.n;
const ringGlobal = [];
for (let g = 0; g < geo.ringLen; g++) ringGlobal.push(g);
const safeSet = geo.safe;
const spreadFull = 360 / n; // edge-to-edge, no gap — tiles into a solid n-gon board outline

return (
<svg viewBox={boardViewBox(game.layout)} className="w-full h-full select-none block" style={{ pointerEvents: "none" }}>
<defs>
<radialGradient id="radialBg" cx="50%" cy="50%" r="75%">
<stop offset="0%" stopColor="#182a4d" />
<stop offset="100%" stopColor="#0a1425" />
</radialGradient>
</defs>
<circle cx={0} cy={0} r={geo.rBase + CELL * 2.4} fill="url(#radialBg)" />

{/* base wedges — solid, edge-to-edge (no angular gap), so together they
tile into one clean n-sided board outline like a real printed board,
each player owning exactly one edge/point of the polygon */}
{game.layout.colors.map((color, i) => {
const a = geo.armAngle(i);
const p1 = polar(a - spreadFull / 2, geo.rBase);
const p2 = polar(a + spreadFull / 2, geo.rBase);
const p3 = polar(a, geo.wedgeApex);
const gid = `radial-base-${color}`;
return (
<g key={color}>
<defs>
<radialGradient id={gid} cx="50%" cy="15%" r="90%">
<stop offset="0%" stopColor={COLOR_LIGHT[color]} />
<stop offset="100%" stopColor={COLOR_HEX[color]} />
</radialGradient>
</defs>
<polygon
points={`${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`}
fill={`url(#${gid})`} stroke="#0a1425" strokeOpacity={0.5} strokeWidth={3}
strokeLinejoin="round"
/>
</g>
);
})}

{/* inner "box" behind each base's 4 token slots, matching the classic
board's cream-colored token tray */}
{game.layout.colors.map((color, i) => {
const p = geo.baseBoxPixel(i);
return (
<rect key={`box-${color}`} x={p.x - CELL * 1.45} y={p.y - CELL * 1.45} width={CELL * 2.9} height={CELL * 2.9} rx={CELL * 0.45}
fill="#fbf7ec" stroke={COLOR_HEX[color]} strokeWidth={2.5} opacity={0.96}
style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.3))" }} />
);
})}
{game.layout.colors.map((color, i) => (
<g key={`slots-${color}`}>
{[0, 1, 2, 3].map((slot) => {
const p = geo.basePixel(i, slot);
return <circle key={slot} cx={p.x} cy={p.y} r={CELL * 0.32} fill="none" stroke={COLOR_HEX[color]} strokeWidth={2} strokeDasharray="3 4" opacity={0.35} />;
})}
</g>
))}

{/* player labels — angled tangent to the board's outer rim, banner-style.
A light halo (paintOrder stroke) keeps the dark text readable no
matter how saturated the wedge color underneath is. */}
{game.layout.colors.map((color, i) => {
const a = geo.armAngle(i);
const p = geo.labelPixel(i);
return (
<text key={`label-${color}`} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle"
fontSize={CELL * 0.3} fontWeight={800} fill="#0a1425"
stroke="#fff" strokeWidth={3} strokeOpacity={0.55} paintOrder="stroke"
transform={`rotate(${labelAngle(a)} ${p.x} ${p.y})`}
style={{ fontFamily: "'Baloo 2', system-ui, sans-serif" }}>
{COLOR_NAME[color]}
</text>
);
})}

{/* home stretch lanes — lead INWARD from the ring to the hub (that's
where "home"/finish is), drawn as a solid colored lane with square
cells, mirroring the square board's colored strip */}
{game.layout.colors.map((color, i) => {
const outer = geo.homeCellPixel(i, 0);
const inner = geo.homeCellPixel(i, 5);
return (
<g key={`home-${color}`}>
<line x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y}
stroke={COLOR_HEX[color]} strokeWidth={CELL * 0.6} strokeLinecap="round" />
{Array.from({ length: 6 }).map((_, k) => {
const p = geo.homeCellPixel(i, k);
return (
<rect key={k} x={p.x - CELL * 0.24} y={p.y - CELL * 0.24} width={CELL * 0.48} height={CELL * 0.48} rx={3}
fill={COLOR_HEX[color]} stroke="#fff" strokeOpacity={0.45} strokeWidth={1} />
);
})}
</g>
);
})}

{/* ring cells — square tiles (classic-Ludo look) instead of plain dots,
sitting directly on the background so the path reads as a string of
tiles rather than a filled circular track. Sized to exactly match
what the ring radius was solved for, so cells never overlap however
many players/cells are on the board. */}
{ringGlobal.map((g) => {
const p = geo.ringCellPixel(g);
const safe = safeSet.has(g);
const half = geo.ringCellSize / 2;
return (
<g key={g}>
<rect x={p.x - half} y={p.y - half} width={geo.ringCellSize} height={geo.ringCellSize} rx={Math.min(4, half)}
fill="#fbf7ec" stroke="#d8cfb5" strokeWidth={1} />
{safe && <Star x={p.x} y={p.y} size={Math.min(7, half * 0.9)} fill="#e8c766" />}
</g>
);
})}

{/* directional arrows at each arm's entry cell, showing which way
tokens travel around the shared path — colored per that arm's color */}
{game.layout.colors.map((color, i) => {
const startG = i * 13;
const a0 = geo.ringCellPixel(startG);
const a1 = geo.ringCellPixel((startG + 1) % geo.ringLen);
const dx = a1.x - a0.x, dy = a1.y - a0.y;
const len = Math.hypot(dx, dy) || 1;
const ux = dx / len, uy = dy / len;
const a0radius = Math.hypot(a0.x, a0.y) || 1;
// Push straight outward along a0's own direction from center — derived
// from its coordinates directly rather than a separate angle lookup.
const outward = { x: (a0.x / a0radius) * (a0radius + geo.ringCellSize * 1.3), y: (a0.y / a0radius) * (a0radius + geo.ringCellSize * 1.3) };
const back = { x: outward.x - ux * CELL * 0.32, y: outward.y - uy * CELL * 0.32 };
const fwd = { x: outward.x + ux * CELL * 0.32, y: outward.y + uy * CELL * 0.32 };
const nx = -uy, ny = ux;
const wing1 = { x: back.x + nx * CELL * 0.18, y: back.y + ny * CELL * 0.18 };
const wing2 = { x: back.x - nx * CELL * 0.18, y: back.y - ny * CELL * 0.18 };
return (
<polygon key={`arrow-${color}`}
points={`${fwd.x},${fwd.y} ${wing1.x},${wing1.y} ${wing2.x},${wing2.y}`}
fill={COLOR_HEX[color]} opacity={0.85} stroke="#fff" strokeOpacity={0.4} strokeWidth={0.75} />
);
})}

{/* hub — a rotated n-gon (echoing the board's own arm count) instead of
a plain circle, matching the polygon board outline it sits inside */}
{(() => {
const hubPts = [];
for (let i = 0; i < n; i++) hubPts.push(polar(geo.armAngle(i) - spreadFull / 2, geo.rHub));
const points = hubPts.map((p) => `${p.x},${p.y}`).join(" ");
return (
<>
<polygon points={points} fill="#151f38" stroke="#f0b429" strokeOpacity={0.5} strokeWidth={2.5} strokeLinejoin="round" />
<circle cx={0} cy={0} r={geo.rHub * 0.5} fill="#f0b429" opacity={0.9} />
<circle cx={0} cy={0} r={geo.rHub * 0.5} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.5} />
</>
);
})()}

{burst && <CaptureBurst x={burst.x} y={burst.y} />}

{tokens.filter((t) => t.kind !== "finished").map((t) => (
<TokenGlyph
key={`${t.color}-${t.idx}`} t={t} color={t.color} size={CELL * 0.46}
movable={movable && movable.color === t.color && movable.indices.includes(t.idx)}
onClick={() => onTokenClick(t.idx)} speedMs={speedMs}
/>
))}

{ghosts.map((g) => (
<CaptureGhost key={g.id} color={g.color} x={g.x} y={g.y} size={CELL * 0.46} />
))}

{movers.map((m) => (
<MovingToken key={m.id} color={m.color} x={m.x} y={m.y} size={CELL * 0.46} />
))}
</svg>
);
}

export default function Board({ game, movableColor, movableIndices, onTokenClick, lastCapture }) {
const allTokens = useMemo(() => buildRenderTokens(game), [game]);
const movable = movableColor ? { color: movableColor, indices: movableIndices || [] } : null;
const speedMs = { slow: 900, normal: 550, fast: 300 }[game.settings.animationSpeed] || 550;

const [burst, setBurst] = useState(null);
const [ghosts, setGhosts] = useState([]); // [{id, color, idx, waypoints, totalMs, x, y}]
const [movers, setMovers] = useState([]); // [{id, color, idx, waypoints, totalMs, x, y}]
const timersRef = useRef([]);
const prevTokensRef = useRef(null);

// Shared duration math for both directions — a bit slower per cell than
// before (per user feedback the old timing felt rushed) and eased with
// easeInOutQuad, so short 1–2 cell hops still feel deliberate instead of
// snapping, while long runs stay capped so they don't drag.
function pathDuration(waypointCount) {
const perCellMs = speedMs / 15;
return Math.min(1800, Math.max(480, waypointCount * perCellMs));
}

// Forward moves: diff the previous tick's token positions against the
// new ones and, for whichever token actually advanced, run a dense
// waypoint tween along its real path instead of letting the static
// token's CSS transition cut a straight line across the board.
useEffect(() => {
const prevTokens = prevTokensRef.current;
prevTokensRef.current = game.tokens;
if (!prevTokens) return;
const colorIdxOf = (c) => game.layout.colors.indexOf(c);
const jobs = [];
Object.entries(game.tokens).forEach(([color, arr]) => {
const prevArr = prevTokens[color];
if (!prevArr) return;
arr.forEach((pos, idx) => {
const oldPos = prevArr[idx];
if (oldPos === undefined || oldPos === pos) return;
if (pos === -1 || pos < oldPos) return; // sent home — the capture-ghost effect owns that animation
const colorIdx = colorIdxOf(color);
const waypoints = buildForwardWaypoints(game.layout, color, colorIdx, idx, oldPos, pos);
if (waypoints.length < 1) return;
jobs.push({
id: `mv-${color}-${idx}-${Date.now()}`, color, idx, waypoints,
totalMs: pathDuration(waypoints.length + 1), x: waypoints[0].x, y: waypoints[0].y,
});
});
});
if (!jobs.length) return;
setMovers((prev) => [...prev, ...jobs]);
const cancels = jobs.map((j) =>
tweenAlongPath(
[{ x: j.x, y: j.y }, ...j.waypoints],
j.totalMs,
(x, y) => setMovers((prev) => prev.map((m) => (m.id === j.id ? { ...m, x, y } : m))),
() => setMovers((prev) => prev.filter((m) => m.id !== j.id))
)
);
return () => {
cancels.forEach((cancel) => cancel());
// If this effect is cleaned up before its movers finish animating
// (e.g. an extra-turn roll moves again before the previous move's
// tween completes), the cancelled tweens above never call their
// onDone. Without this, that mover is orphaned in state forever —
// frozen mid-path, with the real token hidden behind it until a
// page refresh. Removing it here lets the real token immediately
// snap to its correct (already server-confirmed) position instead.
const idsFromThisRun = new Set(jobs.map((j) => j.id));
setMovers((prev) => prev.filter((m) => !idsFromThisRun.has(m.id)));
};
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [game.tokens]);

useEffect(() => {
if (!lastCapture || !lastCapture.captured?.length) return;
const colorIdxOf = (c) => game.layout.colors.indexOf(c);

// burst effect at the capture spot (using the pre-capture pixel, i.e.
// the first waypoint of the reverse path)
const first = lastCapture.captured[0];
if (first && first.from != null) {
const waypoints0 = buildCaptureWaypoints(game.layout, first.color, colorIdxOf(first.color), first.idx, first.from);
setBurst({ x: waypoints0[0].x, y: waypoints0[0].y, key: lastCapture.at });
const bt = setTimeout(() => setBurst(null), 550);
timersRef.current.push(bt);
}

const newGhosts = lastCapture.captured
.filter((c) => c.from != null)
.map((c) => {
const colorIdx = colorIdxOf(c.color);
const waypoints = buildCaptureWaypoints(game.layout, c.color, colorIdx, c.idx, c.from);
// Total run duration scales with distance (a token bumped from near
// the finish line runs further than one bumped just past its own
// spawn), but stays clamped so long runs don't feel sluggish and
// short ones don't feel instant. Also respects the animation-speed
// setting so "slow" games get a slower, more readable bump-home.
const totalMs = pathDuration(waypoints.length);
return {
id: `${lastCapture.at}-${c.color}-${c.idx}`, color: c.color, idx: c.idx,
waypoints, totalMs, x: waypoints[0].x, y: waypoints[0].y,
};
});
if (!newGhosts.length) return;
setGhosts((prev) => [...prev, ...newGhosts]);

const cancels = newGhosts.map((g) =>
tweenAlongPath(
g.waypoints,
g.totalMs,
(x, y) => setGhosts((prev) => prev.map((x2) => (x2.id === g.id ? { ...x2, x, y } : x2))),
() => setGhosts((prev) => prev.filter((x2) => x2.id !== g.id))
)
);

return () => {
cancels.forEach((cancel) => cancel());
timersRef.current.forEach(clearTimeout);
timersRef.current = [];
// If this effect is cleaned up before its ghosts finish animating
// (e.g. a second capture fires in quick succession — an extra turn,
// or another token landing on a fresh cell before the first bump-home
// run completes), the cancelled tweens above never call their onDone.
// Without this, that ghost is orphaned in state forever — frozen
// mid-flight, with the real (already sent-home) token hidden behind
// it until a page refresh. Removing it here lets the real token
// immediately reflect its correct, already server-confirmed position.
const idsFromThisRun = new Set(newGhosts.map((g) => g.id));
setGhosts((prev) => prev.filter((g) => !idsFromThisRun.has(g.id)));
};
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [lastCapture]);

const activeGhostKeys = useMemo(() => new Set(ghosts.map((g) => `${g.color}-${g.idx}`)), [ghosts]);
const activeMoverKeys = useMemo(() => new Set(movers.map((m) => `${m.color}-${m.idx}`)), [movers]);
const tokens = useMemo(
() => allTokens.filter((t) => !activeGhostKeys.has(`${t.color}-${t.idx}`) && !activeMoverKeys.has(`${t.color}-${t.idx}`)),
[allTokens, activeGhostKeys, activeMoverKeys]
);

const Cmp = game.layout.mode === "square" ? SquareBoard : RadialBoard;
return (
<div className="w-full aspect-square max-w-[520px] sm:max-w-[600px] lg:max-w-[680px] mx-auto gold-border rounded-3xl p-1.5 sm:p-2 bg-[#0a1425]">
<Cmp game={game} movable={movable} onTokenClick={onTokenClick} tokens={tokens} speedMs={speedMs} burst={burst} ghosts={ghosts} movers={movers} />
</div>
);
}
