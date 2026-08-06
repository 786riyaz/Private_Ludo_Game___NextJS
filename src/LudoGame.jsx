import React, { useState, useRef, useCallback, useMemo, useEffect } from "react";

/* =========================================================================
   LUDO — board geometry & game constants
   ========================================================================= */

const CELL = 40;
const BOARD = CELL * 15;

// The 52 shared path cells, walked clockwise, starting at RED's exit square.
const PATH = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
  [0,7],
  [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],
  [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
  [7,14],
  [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],
  [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],
  [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
  [7,0],
  [6,0],
];

const START = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const HOME_COLS = {
  red:    [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
  green:  [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
  yellow: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
  blue:   [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]],
};

const QUAD = {
  red:    { r: 0, c: 0 },
  green:  { r: 0, c: 9 },
  yellow: { r: 9, c: 9 },
  blue:   { r: 9, c: 0 },
};
const BASE_SLOTS = [[1.5,1.5],[1.5,3.5],[3.5,1.5],[3.5,3.5]];

const COLOR_HEX = {
  red: "#E5484D",
  green: "#2FA86A",
  yellow: "#F0B429",
  blue: "#3B6FE0",
};
const COLOR_DARK = {
  red: "#9E2A2E",
  green: "#1D6E45",
  yellow: "#A9780F",
  blue: "#204A9C",
};
const COLOR_SOFT = {
  red: "#F9DADB",
  green: "#D9F0E3",
  yellow: "#FBEBC6",
  blue: "#D9E3F9",
};
const COLOR_LIGHT = {
  red: "#F17A7E",
  green: "#5DC791",
  yellow: "#F4C864",
  blue: "#6E93E8",
};

const ALL_COLORS = ["red", "green", "yellow", "blue"];

// Layout offsets for tokens sharing one cell, keyed by how many tokens are
// actually stacked there. Packed tighter/looser depending on count so
// tokens never fully overlap and each stays clickable.
const CLUSTER_OFFSETS = {
  1: [[0, 0]],
  2: [[-9, 0], [9, 0]],
  3: [[-9, 7], [9, 7], [0, -9]],
  4: [[-9, -9], [9, -9], [-9, 9], [9, 9]],
};
const CLUSTER_RADIUS = { 1: 11, 2: 10, 3: 9, 4: 8.5 };

function cellPixel([row, col]) {
  return { x: (col + 0.5) * CELL, y: (row + 0.5) * CELL };
}
function basePixel(color, tokenIdx) {
  const q = QUAD[color];
  const [r, c] = BASE_SLOTS[tokenIdx];
  return { x: (q.c + c) * CELL, y: (q.r + r) * CELL };
}
function globalIndexOf(color, pos) {
  // pos: 0..50 -> index on the shared 52-cell ring
  if (pos < 0 || pos > 50) return null;
  return (START[color] + pos) % 52;
}
// Which "cell" a token occupies, for grouping tokens that land on the same
// square (across colors on the ring, or same color in a home column).
function clusterKey(color, pos) {
  if (pos === -1 || pos === 56) return null; // base slots / finished pile: no clustering needed
  if (pos <= 50) return "ring-" + globalIndexOf(color, pos);
  return "home-" + color + "-" + (pos - 51);
}
function basePathPixel(color, pos) {
  if (pos === -1) return null; // handled separately per-token (fixed base slot)
  if (pos <= 50) return cellPixel(PATH[globalIndexOf(color, pos)]);
  return cellPixel(HOME_COLS[color][Math.min(pos - 51, 5)]);
}

// Build render info for every token: pixel position + radius, accounting
// for how many tokens currently share its square.
function buildRenderTokens(tokens, activeColors) {
  const groups = new Map();
  const list = [];

  activeColors.forEach((color) => {
    tokens[color].forEach((pos, idx) => {
      const item = { color, idx, pos };
      list.push(item);
      if (pos === -1) {
        const p = basePixel(color, idx);
        item.x = p.x; item.y = p.y; item.r = 11;
        return;
      }
      const key = clusterKey(color, pos);
      if (key === null) {
        const p = basePathPixel(color, pos);
        item.x = p.x; item.y = p.y; item.r = 11;
        return;
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
  });

  groups.forEach((items) => {
    const count = items.length;
    // stable order so a token doesn't jump around between renders
    items.sort((a, b) => (a.color + a.idx).localeCompare(b.color + b.idx));
    const base = basePathPixel(items[0].color, items[0].pos);
    const offsets = CLUSTER_OFFSETS[count] || CLUSTER_OFFSETS[4];
    const r = CLUSTER_RADIUS[count] || CLUSTER_RADIUS[4];
    items.forEach((item, i) => {
      const [dx, dy] = offsets[i];
      item.x = base.x + dx;
      item.y = base.y + dy;
      item.r = r;
    });
  });

  return list;
}

/* =========================================================================
   Dice — real 3D cube
   ========================================================================= */

const PIP_LAYOUTS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Static placement of each numbered face on the cube (opposite faces sum to 7).
function faceDefs(half) {
  return [
    { value: 1, transform: `rotateY(0deg) translateZ(${half}px)` },
    { value: 6, transform: `rotateY(180deg) translateZ(${half}px)` },
    { value: 2, transform: `rotateY(90deg) translateZ(${half}px)` },
    { value: 5, transform: `rotateY(-90deg) translateZ(${half}px)` },
    { value: 3, transform: `rotateX(90deg) translateZ(${half}px)` },
    { value: 4, transform: `rotateX(-90deg) translateZ(${half}px)` },
  ];
}
// Cube rotation (mod 360) required to bring each numbered face to the front.
const CUBE_TARGET = {
  1: { x: 0, y: 0 },
  6: { x: 0, y: 180 },
  2: { x: 0, y: 270 },
  5: { x: 0, y: 90 },
  3: { x: 270, y: 0 },
  4: { x: 90, y: 0 },
};
const mod360 = (n) => ((n % 360) + 360) % 360;

function DiceCube({ value, spinTick, disabled, onRoll, accent, size = 74 }) {
  const half = size / 2;
  const faces = useMemo(() => faceDefs(half), [half]);
  const [rot, setRot] = useState({ x: -18, y: -28 });
  const rotRef = useRef(rot);
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    const target = CUBE_TARGET[value] || { x: 0, y: 0 };
    const cur = rotRef.current;
    const dx = mod360(target.x - mod360(cur.x));
    const dy = mod360(target.y - mod360(cur.y));
    const spinsX = 1 + Math.floor(Math.random() * 2);
    const spinsY = 1 + Math.floor(Math.random() * 2);
    const next = { x: cur.x + dx + spinsX * 360, y: cur.y + dy + spinsY * 360 };
    rotRef.current = next;
    setRot(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinTick]);

  return (
    <div style={{ perspective: 520 }}>
      <button
        onClick={onRoll}
        disabled={disabled}
        aria-label="Roll dice"
        style={{
          all: "unset", cursor: disabled ? "not-allowed" : "pointer",
          display: "block", width: size, height: size,
          filter: disabled
            ? "grayscale(0.35) opacity(0.6)"
            : `drop-shadow(0 8px 10px rgba(0,0,0,0.4))`,
        }}
      >
        <div
          style={{
            width: size, height: size, position: "relative",
            transformStyle: "preserve-3d",
            transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            transition: "transform 0.9s cubic-bezier(.2,.85,.28,1.1)",
          }}
        >
          {faces.map((f) => (
            <div
              key={f.value}
              style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(155deg,#fffdf7,#eee2c4)",
                border: `2.5px solid ${accent || "#F0B429"}`,
                borderRadius: size * 0.24,
                display: "grid",
                gridTemplateColumns: "repeat(3,1fr)",
                gridTemplateRows: "repeat(3,1fr)",
                padding: size * 0.15, gap: 2,
                transform: f.transform,
                backfaceVisibility: "hidden",
                boxShadow: "inset 0 2px 4px rgba(0,0,0,0.18)",
              }}
            >
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} style={{
                  borderRadius: "50%",
                  background: (PIP_LAYOUTS[f.value] || []).includes(i) ? "#20242c" : "transparent",
                }} />
              ))}
            </div>
          ))}
        </div>
      </button>
    </div>
  );
}

/* =========================================================================
   Board
   ========================================================================= */

function Star({ x, y, size = 9, fill = "#ffffff" }) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size : size * 0.42;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={fill} opacity={0.9} />;
}

// Small chevron marking the shared path's direction of travel.
function FlowArrow({ from, to, color = "#c9a24a" }) {
  const a = cellPixel(from), b = cellPixel(to);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${a.x},${a.y}) rotate(${angle})`} opacity={0.55}>
      <polygon points="-5,-6 6,0 -5,6" fill={color} />
    </g>
  );
}

function BaseArea({ color }) {
  const q = QUAD[color];
  const ox = q.c * CELL, oy = q.r * CELL;
  const gradId = `baseGrad-${color}`;
  return (
    <g>
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor={COLOR_LIGHT[color]} />
          <stop offset="100%" stopColor={COLOR_HEX[color]} />
        </radialGradient>
      </defs>
      <rect x={ox} y={oy} width={CELL * 6} height={CELL * 6} fill={`url(#${gradId})`} rx={16} />
      <rect x={ox + 3} y={oy + 3} width={CELL * 6 - 6} height={CELL * 6 - 6} fill="none"
        stroke="#ffffff" strokeOpacity={0.35} strokeWidth={2} rx={14} />
      <rect x={ox + CELL * 0.85} y={oy + CELL * 0.85} width={CELL * 4.3} height={CELL * 4.3}
        fill="#fbf7ec" rx={14} style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.18))" }} />
      {BASE_SLOTS.map(([r, c], i) => (
        <circle key={i} cx={(q.c + c) * CELL} cy={(q.r + r) * CELL} r={14}
          fill="none" stroke={COLOR_HEX[color]} strokeWidth={2} strokeDasharray="3 4" opacity={0.3} />
      ))}
    </g>
  );
}

// Brief star-burst shown at the cell where a capture just happened.
function CaptureBurst({ x, y }) {
  return (
    <g transform={`translate(${x},${y})`} style={{ pointerEvents: "none" }}>
      <circle r={4} fill="#fff">
        <animate attributeName="r" values="4;26" dur="0.55s" fill="freeze" />
        <animate attributeName="opacity" values="0.9;0" dur="0.55s" fill="freeze" />
      </circle>
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (Math.PI / 4) * i;
        return (
          <line key={i} x1={0} y1={0} x2={Math.cos(a) * 8} y2={Math.sin(a) * 8}
            stroke="#ffcf4d" strokeWidth={3} strokeLinecap="round">
            <animate attributeName="x2" values={`${Math.cos(a)*8};${Math.cos(a)*30}`} dur="0.5s" fill="freeze" />
            <animate attributeName="y2" values={`${Math.sin(a)*8};${Math.sin(a)*30}`} dur="0.5s" fill="freeze" />
            <animate attributeName="opacity" values="1;0" dur="0.5s" fill="freeze" />
          </line>
        );
      })}
    </g>
  );
}

const FLOW_SAMPLES = [2, 15, 28, 41];

function Board({ tokens, movable, onTokenClick, activeColors, currentColor, burst }) {
  const cx = BOARD / 2, cy = BOARD / 2, half = CELL * 1.5;
  const renderTokens = useMemo(
    () => buildRenderTokens(tokens, activeColors),
    [tokens, activeColors]
  );
  const isMovableTok = (color, idx) =>
    !!movable && movable.color === color && movable.indices.includes(idx);

  // Draw current player's own tokens last (on top), and movable ones last of all,
  // so nothing you can act on is ever hidden underneath another token.
  const ordered = [...renderTokens].sort((a, b) => {
    const aTop = isMovableTok(a.color, a.idx) ? 2 : a.color === currentColor ? 1 : 0;
    const bTop = isMovableTok(b.color, b.idx) ? 2 : b.color === currentColor ? 1 : 0;
    return aTop - bTop;
  });

  return (
    <svg viewBox={`0 0 ${BOARD} ${BOARD}`} width="100%" style={{ maxWidth: 620, display: "block" }}>
      <defs>
        <filter id="tokenGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="tokenShadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#000" floodOpacity="0.35" />
        </filter>
        <radialGradient id="centerGlow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={BOARD} height={BOARD} fill="#fbf7ec" rx={22} />

      {/* base quadrants */}
      {ALL_COLORS.map((c) => <BaseArea key={c} color={c} />)}

      {/* cross arms background */}
      <rect x={CELL * 6} y={0} width={CELL * 3} height={BOARD} fill="#fbf7ec" />
      <rect x={0} y={CELL * 6} width={BOARD} height={CELL * 3} fill="#fbf7ec" />

      {/* path cell grid lines + fills */}
      {PATH.map(([r, c], i) => {
        const isStart = Object.values(START).includes(i);
        const startColor = ALL_COLORS.find((col) => START[col] === i);
        return (
          <rect key={"p" + i} x={c * CELL} y={r * CELL} width={CELL} height={CELL}
            fill={isStart ? COLOR_HEX[startColor] : "#fff"} stroke="#e3d9b8" strokeWidth={1} />
        );
      })}

      {/* home column cells, colored */}
      {ALL_COLORS.map((color) =>
        HOME_COLS[color].map(([r, c], i) => (
          <rect key={color + "h" + i} x={c * CELL} y={r * CELL} width={CELL} height={CELL}
            fill={COLOR_HEX[color]} stroke="#e3d9b8" strokeWidth={1} opacity={0.94} />
        ))
      )}

      {/* directional flow arrows */}
      {FLOW_SAMPLES.map((i) => (
        <FlowArrow key={"f" + i} from={PATH[i]} to={PATH[i + 1]} />
      ))}

      {/* safe stars */}
      {[...SAFE].map((idx) => {
        const { x, y } = cellPixel(PATH[idx]);
        return <Star key={"s" + idx} x={x} y={y} />;
      })}

      {/* center home triangle */}
      <g style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.25))" }}>
        <polygon points={`${cx-half},${cy-half} ${cx+half},${cy-half} ${cx},${cy}`} fill={COLOR_HEX.green} />
        <polygon points={`${cx+half},${cy-half} ${cx+half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.yellow} />
        <polygon points={`${cx-half},${cy+half} ${cx+half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.blue} />
        <polygon points={`${cx-half},${cy-half} ${cx-half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.red} />
        <circle cx={cx} cy={cy} r={half * 0.62} fill="url(#centerGlow)" />
      </g>

      {/* outer border */}
      <rect x={2} y={2} width={BOARD-4} height={BOARD-4} fill="none" stroke="#c9a24a" strokeWidth={5} rx={20} />
      <rect x={7} y={7} width={BOARD-14} height={BOARD-14} fill="none" stroke="#c9a24a" strokeWidth={1} rx={16} opacity={0.5} />

      {/* tokens */}
      {ordered.map(({ color, idx, pos, x, y, r }) => {
        const isMovable = isMovableTok(color, idx);
        const isCurrent = currentColor === color;
        return (
          <g
            key={color + idx}
            transform={`translate(${x} ${y})`}
            style={{
              transition: "transform 0.22s cubic-bezier(.4,0,.2,1)",
              cursor: isMovable ? "pointer" : "default",
            }}
            onClick={() => isMovable && onTokenClick(color, idx)}
          >
            {/* halo marking every token belonging to the player whose turn it is */}
            {isCurrent && (
              <circle r={r + 6} fill="none" stroke={COLOR_HEX[color]}
                strokeWidth={2} opacity={0.55} />
            )}
            {/* larger, high-contrast pulsing ring + glow for tokens that can actually move */}
            {isMovable && (
              <>
                <circle r={r + 9} fill="none" stroke="#ffffff" strokeWidth={3}
                  filter="url(#tokenGlow)">
                  <animate attributeName="r" values={`${r+7};${r+12};${r+7}`} dur="0.9s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="1;0.35;1" dur="0.9s" repeatCount="indefinite" />
                </circle>
                <circle r={r + 4} fill="none" stroke="#20242c" strokeWidth={1.5} opacity={0.6} />
                {/* invisible larger hit target so it's easy to tap even when clustered */}
                <circle r={r + 10} fill="transparent" />
              </>
            )}
            <g filter="url(#tokenShadow)">
              <ellipse cx={0} cy={r * 0.75} rx={r * 0.9} ry={r * 0.32} fill="#000" opacity={0.18} />
              <circle r={r} fill={COLOR_HEX[color]}
                stroke={pos === -1 ? "#00000022" : COLOR_DARK[color]} strokeWidth={2.5} />
              <circle cx={0} cy={-r * 0.15} r={r * 0.62} fill="none" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={2} />
              <circle cx={-r * 0.27} cy={-r * 0.3} r={r * 0.3} fill="#ffffff" opacity={0.6} />
            </g>
          </g>
        );
      })}

      {burst && <CaptureBurst x={burst.x} y={burst.y} />}
    </svg>
  );
}

/* =========================================================================
   Setup screen
   ========================================================================= */

const DEFAULT_NAMES = { red: "Player 1", green: "Player 2", yellow: "Player 3", blue: "Player 4" };

function MiniToken({ color, size = 22 }) {
  const r = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={r} cy={r} r={r - 1.5} fill={COLOR_HEX[color]} stroke={COLOR_DARK[color]} strokeWidth={1.5} />
      <circle cx={r - r * 0.28} cy={r - r * 0.28} r={r * 0.3} fill="#fff" opacity={0.6} />
    </svg>
  );
}

function SetupScreen({ onStart }) {
  const [mode, setMode] = useState(4);
  const activeColors = mode === 4 ? ["red", "green", "yellow", "blue"] : ["red", "yellow"];
  const [names, setNames] = useState(DEFAULT_NAMES);

  const setName = (color, val) => setNames((n) => ({ ...n, [color]: val || DEFAULT_NAMES[color] }));

  return (
    <div style={styles.setupWrap}>
      <div style={styles.setupCard}>
        <div style={styles.logo}>
          <span style={{ color: COLOR_HEX.red }}>L</span>
          <span style={{ color: COLOR_HEX.green }}>U</span>
          <span style={{ color: COLOR_HEX.yellow }}>D</span>
          <span style={{ color: COLOR_HEX.blue }}>O</span>
        </div>
        <div style={styles.setupSub}>Roll. Race. Reach home first.</div>

        <div style={styles.sectionLabel}>PLAYERS</div>
        <div style={{ display: "flex", gap: 12, marginBottom: 26 }}>
          {[2, 4].map((n) => (
            <button key={n} onClick={() => setMode(n)}
              style={{ ...styles.modeBtn, ...(mode === n ? styles.modeBtnActive : {}) }}>
              {n} Players
            </button>
          ))}
        </div>

        <div style={styles.sectionLabel}>NAME YOUR PLAYERS</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 30 }}>
          {activeColors.map((c) => (
            <div key={c} style={{ ...styles.nameRow, borderColor: COLOR_HEX[c] + "55" }}>
              <MiniToken color={c} />
              <input
                style={styles.nameInput}
                defaultValue={DEFAULT_NAMES[c]}
                maxLength={14}
                onChange={(e) => setName(c, e.target.value)}
                placeholder={DEFAULT_NAMES[c]}
              />
            </div>
          ))}
        </div>

        <button style={styles.playBtn} onClick={() => onStart(activeColors, names)}>
          Start Game
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
   Main game
   ========================================================================= */

function emptyTokens() {
  return { red: [-1,-1,-1,-1], green: [-1,-1,-1,-1], yellow: [-1,-1,-1,-1], blue: [-1,-1,-1,-1] };
}

const STEP_MS = 190;

export default function LudoGame() {
  const [phase, setPhase] = useState("setup"); // setup | playing | over
  const [activeColors, setActiveColors] = useState(["red","green","yellow","blue"]);
  const [names, setNames] = useState(DEFAULT_NAMES);
  const [tokens, setTokens] = useState(emptyTokens());
  const [turnIdx, setTurnIdx] = useState(0);
  const [dice, setDice] = useState(1);
  const [rolling, setRolling] = useState(false);
  const [spinTick, setSpinTick] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [consecSix, setConsecSix] = useState(0);
  const [movable, setMovable] = useState(null); // {color, indices}
  const [message, setMessage] = useState("Roll the dice to begin.");
  const [winner, setWinner] = useState(null);
  const [burst, setBurst] = useState(null);
  const rollLock = useRef(false);
  const stepTimer = useRef(null);

  const currentColor = activeColors[turnIdx];

  useEffect(() => () => clearTimeout(stepTimer.current), []);

  const startGame = (colors, playerNames) => {
    setActiveColors(colors);
    setNames({ ...DEFAULT_NAMES, ...playerNames });
    setTokens(emptyTokens());
    setTurnIdx(0);
    setDice(1);
    setConsecSix(0);
    setMovable(null);
    setWinner(null);
    setBurst(null);
    setAnimating(false);
    setMessage(`${(playerNames && playerNames[colors[0]]) || DEFAULT_NAMES[colors[0]]}'s turn — roll the dice.`);
    setPhase("playing");
  };

  const advanceTurn = useCallback(() => {
    setMovable(null);
    setConsecSix(0);
    setTurnIdx((t) => {
      const next = (t + 1) % activeColors.length;
      setMessage(`${names[activeColors[next]]}'s turn — roll the dice.`);
      return next;
    });
  }, [activeColors, names]);

  const computeMovable = (color, diceVal, tk) =>
    tk[color]
      .map((pos, i) => ({ i, pos }))
      .filter(({ pos }) => pos !== 56 && ((pos === -1 && diceVal === 6) || (pos >= 0 && pos + diceVal <= 56)))
      .map(({ i }) => i);

  // Apply captures / win-checks once a token has finished sliding into its
  // final square, then hand the turn onward.
  const finalizeMove = useCallback((color, tokenIdx, newPos, diceVal) => {
    setTokens((prev) => {
      const tk = { red: [...prev.red], green: [...prev.green], yellow: [...prev.yellow], blue: [...prev.blue] };
      tk[color][tokenIdx] = newPos;

      let captured = false;
      let captureIdx = null;
      if (newPos <= 50) {
        const g = globalIndexOf(color, newPos);
        if (!SAFE.has(g)) {
          for (const other of ALL_COLORS) {
            if (other === color) continue;
            tk[other] = tk[other].map((p) => {
              if (p >= 0 && p <= 50 && globalIndexOf(other, p) === g) {
                captured = true;
                captureIdx = g;
                return -1;
              }
              return p;
            });
          }
        }
      }

      const reachedHome = newPos === 56;
      const finishedAll = tk[color].every((p) => p === 56);

      setTimeout(() => {
        setAnimating(false);
        if (captured && captureIdx !== null) {
          const { x, y } = cellPixel(PATH[captureIdx]);
          const key = Date.now();
          setBurst({ x, y, key });
          setTimeout(() => setBurst((b) => (b && b.key === key ? null : b)), 600);
        }
        if (finishedAll) {
          setWinner(color);
          setPhase("over");
          setMessage(`${names[color]} wins! 🏆`);
          return;
        }
        let msg = `${names[color]} moved.`;
        if (captured) msg = `${names[color]} sent an opponent token home!`;
        if (reachedHome) msg = `${names[color]} got a token home!`;
        setMessage(msg);

        const bonusTurn = diceVal === 6 || captured || reachedHome;
        setMovable(null);
        if (bonusTurn) {
          setMessage((m) => m + " Roll again!");
        } else {
          advanceTurn();
        }
      }, 0);

      return tk;
    });
  }, [advanceTurn, names]);

  // Animate a token stepping through every intermediate square instead of
  // teleporting straight to its destination.
  const doMove = useCallback((color, tokenIdx, diceVal) => {
    setMovable(null);
    setAnimating(true);
    setTokens((prevOuter) => {
      const oldPos = prevOuter[color][tokenIdx];
      const newPos = oldPos === -1 ? 0 : oldPos + diceVal;
      const seq = oldPos === -1 ? [0] : Array.from({ length: diceVal }, (_, i) => oldPos + i + 1);

      let i = 0;
      const stepFn = () => {
        const stepPos = seq[i];
        setTokens((prev) => {
          const tk = { ...prev, [color]: [...prev[color]] };
          tk[color][tokenIdx] = stepPos;
          return tk;
        });
        i++;
        if (i < seq.length) {
          stepTimer.current = setTimeout(stepFn, STEP_MS);
        } else {
          stepTimer.current = setTimeout(() => finalizeMove(color, tokenIdx, newPos, diceVal), STEP_MS + 70);
        }
      };
      stepTimer.current = setTimeout(stepFn, 20);
      return prevOuter;
    });
  }, [finalizeMove]);

  const resolveRoll = useCallback((value) => {
    const color = currentColor;

    if (value === 6) {
      const nextSix = consecSix + 1;
      if (nextSix >= 3) {
        setConsecSix(0);
        setMessage(`Three 6's in a row — ${names[color]}'s turn is forfeited!`);
        advanceTurn();
        return;
      }
      setConsecSix(nextSix);
    } else {
      setConsecSix(0);
    }

    const opts = computeMovable(color, value, tokens);
    if (opts.length === 0) {
      setMessage(`${names[color]} rolled ${value} — no moves available.`);
      if (value === 6) {
        setMessage((m) => m + " Roll again!");
      } else {
        advanceTurn();
      }
      return;
    }
    if (opts.length === 1) {
      setMessage(`${names[color]} rolled ${value}.`);
      doMove(color, opts[0], value);
      return;
    }
    setMessage(`${names[color]} rolled ${value} — choose a token to move.`);
    setMovable({ color, indices: opts });
  }, [currentColor, consecSix, tokens, names, advanceTurn, doMove]);

  const handleTokenClick = (color, idx) => {
    if (animating || !movable || movable.color !== color || !movable.indices.includes(idx)) return;
    const d = dice;
    setMovable(null);
    doMove(color, idx, d);
  };

  const rollDice = () => {
    if (rollLock.current || rolling || movable || animating || phase !== "playing") return;
    rollLock.current = true;
    setRolling(true);
    const final = 1 + Math.floor(Math.random() * 6);
    setDice(final);
    setSpinTick((t) => t + 1);
    setTimeout(() => {
      setRolling(false);
      rollLock.current = false;
      resolveRoll(final);
    }, 900);
  };

  const resetGame = () => setPhase("setup");

  if (phase === "setup") {
    return (
      <div style={styles.appRoot}>
        <GlobalStyle />
        <SetupScreen onStart={startGame} />
      </div>
    );
  }

  return (
    <div style={styles.appRoot}>
      <GlobalStyle />
      <div style={styles.playWrap}>
        <div style={styles.header}>
          <div style={styles.logoSmall}>
            <span style={{ color: COLOR_HEX.red }}>L</span>
            <span style={{ color: COLOR_HEX.green }}>U</span>
            <span style={{ color: COLOR_HEX.yellow }}>D</span>
            <span style={{ color: COLOR_HEX.blue }}>O</span>
          </div>
          <button style={styles.newGameBtn} onClick={resetGame}>New Game</button>
        </div>

        <div style={styles.mainRow}>
          <div style={styles.boardWrap}>
            <Board
              tokens={tokens}
              movable={movable}
              onTokenClick={handleTokenClick}
              activeColors={activeColors}
              currentColor={currentColor}
              burst={burst}
            />
          </div>

          <div style={styles.sidePanel}>
            <div style={{ ...styles.turnCard, borderColor: COLOR_HEX[currentColor] + "66" }}>
              <div style={{ ...styles.turnDot, background: COLOR_HEX[currentColor] }} className="pulseDot" />
              <div>
                <div style={styles.turnLabel}>Current turn</div>
                <div style={styles.turnName}>{names[currentColor]}</div>
              </div>
            </div>

            <div style={styles.diceRow}>
              <DiceCube
                value={dice}
                spinTick={spinTick}
                disabled={rolling || !!movable || animating || phase !== "playing"}
                onRoll={rollDice}
                accent={COLOR_HEX[currentColor]}
              />
              <div style={styles.diceHint}>
                {movable ? "Tap a glowing token" : rolling ? "Rolling…" : animating ? "Moving…" : "Tap the dice to roll"}
              </div>
            </div>

            <div key={message} style={{ ...styles.message, borderLeftColor: COLOR_HEX[currentColor] }} className="fadeIn">
              {message}
            </div>

            <div style={styles.playersList}>
              {activeColors.map((c) => {
                const finished = tokens[c].filter((p) => p === 56).length;
                return (
                  <div key={c} style={{
                    ...styles.playerRow,
                    outline: c === currentColor ? `2px solid ${COLOR_HEX[c]}` : "2px solid transparent",
                    background: c === currentColor ? COLOR_SOFT[c] : "#1a2242",
                  }}>
                    <MiniToken color={c} />
                    <span style={{ ...styles.playerName, color: c === currentColor ? "#1a1408" : "#f4efe0" }}>
                      {names[c]}
                    </span>
                    <span style={{ ...styles.playerScore, color: c === currentColor ? "#1a1408aa" : "#f4efe0a6" }}>
                      {finished}/4 home
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {phase === "over" && winner && (
        <div style={styles.overlay}>
          <Confetti colors={activeColors.map((c) => COLOR_HEX[c])} />
          <div style={styles.winnerCard}>
            <div style={{ fontSize: 46 }} className="bounceIn">🏆</div>
            <div style={{ ...styles.winnerName, color: COLOR_HEX[winner] }}>
              {names[winner]} wins!
            </div>
            <button style={styles.playBtn} onClick={resetGame}>Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   Confetti (victory screen)
   ========================================================================= */

function Confetti({ colors }) {
  const pieces = useMemo(() => Array.from({ length: 60 }).map((_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 1.2,
    dur: 2.4 + Math.random() * 1.6,
    color: colors[i % colors.length],
    size: 6 + Math.random() * 6,
    rot: Math.random() * 360,
  })), [colors]);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {pieces.map((p) => (
        <div key={p.id} style={{
          position: "absolute", top: -20, left: `${p.left}%`,
          width: p.size, height: p.size * 0.5, background: p.color,
          transform: `rotate(${p.rot}deg)`,
          animation: `confettiFall ${p.dur}s linear ${p.delay}s infinite`,
          borderRadius: 2, opacity: 0.9,
        }} />
      ))}
    </div>
  );
}

/* =========================================================================
   Styles
   ========================================================================= */

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Nunito:wght@400;600;700&display=swap');
      * { box-sizing: border-box; }
      @keyframes confettiFall {
        0%   { transform: translateY(0) rotate(0deg); opacity: 1; }
        100% { transform: translateY(110vh) rotate(360deg); opacity: 0.9; }
      }
      @keyframes pulseDot {
        0%, 100% { box-shadow: 0 0 0 0 rgba(255,255,255,0.5); }
        50%      { box-shadow: 0 0 0 6px rgba(255,255,255,0); }
      }
      .pulseDot { animation: pulseDot 1.6s ease-in-out infinite; }
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(-3px); }
        to   { opacity: 1; transform: translateY(0); }
      }
      .fadeIn { animation: fadeIn 0.25s ease-out; }
      @keyframes bounceIn {
        0%   { transform: scale(0.3); opacity: 0; }
        55%  { transform: scale(1.15); opacity: 1; }
        100% { transform: scale(1); }
      }
      .bounceIn { animation: bounceIn 0.5s cubic-bezier(.2,.9,.3,1.2); }
      input:focus { outline: none; border-color: #F0B429 !important; }
    `}</style>
  );
}

const styles = {
  appRoot: {
    minHeight: "100vh", width: "100%",
    background: "radial-gradient(circle at 30% 10%, #1d2748, #0d1226 70%)",
    fontFamily: "'Nunito', sans-serif",
    color: "#f4efe0",
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: 20,
  },
  setupWrap: { display: "flex", alignItems: "center", justifyContent: "center", width: "100%" },
  setupCard: {
    background: "linear-gradient(165deg,#1f2a4d,#141b34)",
    border: "1px solid #33406e",
    borderRadius: 24, padding: "40px 36px", width: 400, maxWidth: "92vw",
    boxShadow: "0 20px 60px rgba(0,0,0,0.5)", textAlign: "center",
  },
  logo: { fontFamily: "'Baloo 2', sans-serif", fontSize: 48, fontWeight: 800, letterSpacing: 4 },
  logoSmall: { fontFamily: "'Baloo 2', sans-serif", fontSize: 26, fontWeight: 800, letterSpacing: 3 },
  setupSub: { opacity: 0.65, marginTop: 6, marginBottom: 34, fontSize: 14 },
  sectionLabel: { fontSize: 11, letterSpacing: 2, opacity: 0.5, textAlign: "left", marginBottom: 10, fontWeight: 700 },
  modeBtn: {
    flex: 1, padding: "12px 0", borderRadius: 12, border: "1px solid #3a466f",
    background: "#1a2242", color: "#f4efe0", fontFamily: "'Nunito',sans-serif",
    fontWeight: 700, fontSize: 14, cursor: "pointer",
  },
  modeBtnActive: { background: "#F0B429", color: "#1a1408", border: "1px solid #F0B429" },
  nameRow: {
    display: "flex", alignItems: "center", gap: 10, background: "#1a2242",
    border: "1.5px solid #3a466f", borderRadius: 10, padding: "8px 12px",
  },
  nameInput: {
    flex: 1, background: "transparent", border: "none", color: "#f4efe0",
    fontFamily: "'Nunito',sans-serif", fontWeight: 700, fontSize: 14, padding: "4px 2px",
    borderBottom: "1.5px solid transparent",
  },
  dot: { width: 12, height: 12, borderRadius: "50%", display: "inline-block" },
  playBtn: {
    width: "100%", padding: "14px 0", borderRadius: 14, border: "none",
    background: "linear-gradient(155deg,#F0B429,#c98f16)", color: "#1a1408",
    fontFamily: "'Baloo 2', sans-serif", fontWeight: 700, fontSize: 18, cursor: "pointer",
    boxShadow: "0 8px 18px rgba(240,180,41,0.35)",
  },
  playWrap: { width: "100%", maxWidth: 980 },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  newGameBtn: {
    padding: "9px 16px", borderRadius: 10, border: "1px solid #3a466f",
    background: "#1a2242", color: "#f4efe0", fontWeight: 700, fontSize: 13, cursor: "pointer",
  },
  mainRow: { display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start", justifyContent: "center" },
  boardWrap: {
    background: "linear-gradient(165deg,#1f2a4d,#141b34)", padding: 14, borderRadius: 24,
    border: "1px solid #33406e", boxShadow: "0 20px 60px rgba(0,0,0,0.45)", flex: "0 0 auto",
  },
  sidePanel: { width: 290, display: "flex", flexDirection: "column", gap: 16 },
  turnCard: {
    display: "flex", alignItems: "center", gap: 12, background: "linear-gradient(165deg,#1f2a4d,#141b34)",
    border: "1.5px solid #33406e", borderRadius: 16, padding: "14px 16px", transition: "border-color 0.3s",
  },
  turnDot: { width: 20, height: 20, borderRadius: "50%", flexShrink: 0 },
  turnLabel: { fontSize: 11, opacity: 0.6, letterSpacing: 1 },
  turnName: { fontSize: 17, fontWeight: 700, fontFamily: "'Baloo 2', sans-serif" },
  diceRow: {
    display: "flex", alignItems: "center", gap: 14, background: "linear-gradient(165deg,#1f2a4d,#141b34)",
    border: "1px solid #33406e", borderRadius: 16, padding: "14px 16px",
  },
  diceHint: { fontSize: 13, opacity: 0.7, fontWeight: 600 },
  message: {
    background: "#141b34", border: "1px solid #33406e", borderLeft: "4px solid #F0B429",
    borderRadius: 12, padding: "12px 14px", fontSize: 13.5, lineHeight: 1.4, minHeight: 40,
  },
  playersList: { display: "flex", flexDirection: "column", gap: 8 },
  playerRow: {
    display: "flex", alignItems: "center", gap: 10, borderRadius: 10,
    padding: "9px 12px", fontSize: 13, transition: "background 0.25s, outline-color 0.25s",
  },
  playerName: { fontWeight: 700, flex: 1 },
  playerScore: { fontSize: 12 },
  overlay: {
    position: "fixed", inset: 0, background: "rgba(6,9,20,0.7)",
    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50,
    overflow: "hidden",
  },
  winnerCard: {
    background: "linear-gradient(165deg,#1f2a4d,#141b34)", border: "1px solid #33406e",
    borderRadius: 24, padding: "36px 40px", textAlign: "center", width: 320,
    boxShadow: "0 20px 60px rgba(0,0,0,0.6)", position: "relative", zIndex: 1,
  },
  winnerName: { fontFamily: "'Baloo 2', sans-serif", fontSize: 24, fontWeight: 800, margin: "10px 0 24px" },
};
