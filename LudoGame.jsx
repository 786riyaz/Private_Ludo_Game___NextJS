import React, { useState, useRef, useCallback, useMemo, useEffect } from "react";

/* =========================================================================
   LUDO — board geometry & game constants
   ========================================================================= */

const CELL = 40;
const BOARD = CELL * 15;

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
const COLOR_LIGHT = {
  red: "#FF9A9D",
  green: "#77E3AA",
  yellow: "#FFDE8E",
  blue: "#8DB4FF",
};

const ALL_COLORS = ["red", "green", "yellow", "blue"];
const DEFAULT_NAMES = { red: "Player 1", green: "Player 2", yellow: "Player 3", blue: "Player 4" };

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
  if (pos === -1) return basePixel(color, 0);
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
   Dice — real 3D cube, tumbles while rolling, settles on the rolled face
   ========================================================================= */

const PIP_LAYOUTS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Rotation that brings each numbered face to point straight at the viewer.
// Opposite faces sum to 7, matching a real die: 1↔6, 2↔5, 3↔4.
const FACE_ROTATION = {
  1: "rotateX(0deg) rotateY(0deg)",
  6: "rotateX(0deg) rotateY(180deg)",
  2: "rotateX(0deg) rotateY(-90deg)",
  5: "rotateX(0deg) rotateY(90deg)",
  3: "rotateX(-90deg) rotateY(0deg)",
  4: "rotateX(90deg) rotateY(0deg)",
};
const FACE_TRANSFORM = {
  1: "translateZ(28px)",
  6: "rotateY(180deg) translateZ(28px)",
  2: "rotateY(90deg) translateZ(28px)",
  5: "rotateY(-90deg) translateZ(28px)",
  3: "rotateX(90deg) translateZ(28px)",
  4: "rotateX(-90deg) translateZ(28px)",
};

function DiceFace({ n }) {
  const cells = PIP_LAYOUTS[n];
  return (
    <div className={`dice-face face-${n}`} style={{ transform: FACE_TRANSFORM[n] }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="pip-cell">
          {cells.includes(i) && <span className="pip" />}
        </div>
      ))}
    </div>
  );
}

function Dice({ value, rolling, disabled, onRoll, accent }) {
  return (
    <button
      onClick={onRoll}
      disabled={disabled}
      className={"dice-btn" + (disabled ? " dice-btn-disabled" : "")}
      style={{ "--dice-accent": accent || "#F0B429" }}
      aria-label="Roll dice"
    >
      <div className="dice-scene">
        <div
          className={"dice-cube" + (rolling ? " rolling" : "")}
          style={!rolling ? { transform: FACE_ROTATION[value] } : undefined}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => <DiceFace key={n} n={n} />)}
        </div>
        <div className="dice-shadow" />
      </div>
    </button>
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
  return <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={fill} opacity={0.85} />;
}

function EntryArrow({ color }) {
  // Derived from the path geometry itself (never hard-coded), so it can
  // never drift out of sync with the actual movement direction.
  const p0 = cellPixel(PATH[globalIndexOf(color, 0)]);
  const p1 = cellPixel(PATH[globalIndexOf(color, 1)]);
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const px = -uy, py = ux;
  const size = 8;
  const tip = { x: p0.x + ux * size, y: p0.y + uy * size };
  const b1 = { x: p0.x - ux * size * 0.55 + px * size * 0.8, y: p0.y - uy * size * 0.55 + py * size * 0.8 };
  const b2 = { x: p0.x - ux * size * 0.55 - px * size * 0.8, y: p0.y - uy * size * 0.55 - py * size * 0.8 };
  return (
    <polygon
      points={`${tip.x},${tip.y} ${b1.x},${b1.y} ${b2.x},${b2.y}`}
      fill="#ffffff" stroke={COLOR_DARK[color]} strokeWidth={0.8} opacity={0.9}
    />
  );
}

function BaseArea({ color }) {
  const q = QUAD[color];
  const ox = q.c * CELL, oy = q.r * CELL;
  return (
    <g>
      <rect x={ox} y={oy} width={CELL * 6} height={CELL * 6} fill={`url(#baseGrad-${color})`} rx={16} />
      <rect x={ox + CELL * 0.85} y={oy + CELL * 0.85} width={CELL * 4.3} height={CELL * 4.3}
        fill="#fbf7ec" rx={14} stroke="#00000014" strokeWidth={1} />
      {BASE_SLOTS.map(([r, c], i) => (
        <circle key={i} cx={(q.c + c) * CELL} cy={(q.r + r) * CELL} r={14}
          fill="#00000006" stroke={COLOR_HEX[color]} strokeWidth={2} strokeDasharray="3 4" opacity={0.4} />
      ))}
    </g>
  );
}

function TokenGlyph({ x, y, r, color, dim }) {
  return (
    <g opacity={dim ? 0.55 : 1}>
      <ellipse cx={x} cy={y + r * 0.72} rx={r * 0.88} ry={r * 0.32} fill="#000" opacity={0.2} />
      <circle cx={x} cy={y} r={r} fill={`url(#tokenGrad-${color})`} stroke={COLOR_DARK[color]} strokeWidth={2.25} />
      <circle cx={x - r * 0.28} cy={y - r * 0.3} r={r * 0.3} fill="#ffffff" opacity={0.6} />
    </g>
  );
}

function Board({ tokens, movable, onTokenClick, activeColors, currentColor, animating, burst }) {
  const cx = BOARD / 2, cy = BOARD / 2, half = CELL * 1.5;

  const renderTokens = useMemo(() => {
    const list = buildRenderTokens(tokens, activeColors);
    if (!animating) return list;
    return list.filter((t) => !(t.color === animating.color && t.idx === animating.idx));
  }, [tokens, activeColors, animating]);

  const isMovableTok = (color, idx) =>
    !!movable && movable.color === color && movable.indices.includes(idx);

  // Draw current player's own tokens last (on top), and movable ones last of all,
  // so nothing you can act on is ever hidden underneath another token.
  const ordered = [...renderTokens].sort((a, b) => {
    const aTop = isMovableTok(a.color, a.idx) ? 2 : a.color === currentColor ? 1 : 0;
    const bTop = isMovableTok(b.color, b.idx) ? 2 : b.color === currentColor ? 1 : 0;
    return aTop - bTop;
  });

  const animPixel = animating
    ? animating.pos === -1
      ? basePixel(animating.color, animating.idx)
      : basePathPixel(animating.color, animating.pos)
    : null;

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
        {ALL_COLORS.map((c) => (
          <radialGradient key={"tg" + c} id={`tokenGrad-${c}`} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor={COLOR_LIGHT[c]} />
            <stop offset="65%" stopColor={COLOR_HEX[c]} />
            <stop offset="100%" stopColor={COLOR_DARK[c]} />
          </radialGradient>
        ))}
        {ALL_COLORS.map((c) => (
          <linearGradient key={"bg" + c} id={`baseGrad-${c}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={COLOR_LIGHT[c]} />
            <stop offset="100%" stopColor={COLOR_HEX[c]} />
          </linearGradient>
        ))}
      </defs>
      <rect x={0} y={0} width={BOARD} height={BOARD} fill="#fbf7ec" rx={20} />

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
            fill={isStart ? COLOR_HEX[startColor] : "#fff"} stroke="#d8cead" strokeWidth={1} />
        );
      })}

      {/* home column cells, colored */}
      {ALL_COLORS.map((color) =>
        HOME_COLS[color].map(([r, c], i) => (
          <rect key={color + "h" + i} x={c * CELL} y={r * CELL} width={CELL} height={CELL}
            fill={COLOR_HEX[color]} stroke="#d8cead" strokeWidth={1} opacity={0.92} />
        ))
      )}

      {/* safe stars */}
      {[...SAFE].map((idx) => {
        const { x, y } = cellPixel(PATH[idx]);
        return <Star key={"s" + idx} x={x} y={y} />;
      })}

      {/* entry arrows, one per color, direction derived from the path itself */}
      {ALL_COLORS.map((c) => <EntryArrow key={"ar" + c} color={c} />)}

      {/* center home triangle */}
      <g>
        <polygon points={`${cx-half},${cy-half} ${cx+half},${cy-half} ${cx},${cy}`} fill={COLOR_HEX.green} />
        <polygon points={`${cx+half},${cy-half} ${cx+half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.yellow} />
        <polygon points={`${cx-half},${cy+half} ${cx+half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.blue} />
        <polygon points={`${cx-half},${cy-half} ${cx-half},${cy+half} ${cx},${cy}`} fill={COLOR_HEX.red} />
        <circle cx={cx} cy={cy} r={7} fill="#fbf7ec" opacity={0.9} />
      </g>

      {/* outer border */}
      <rect x={1} y={1} width={BOARD-2} height={BOARD-2} fill="none" stroke="#c9a24a" strokeWidth={4} rx={20} />

      {/* tokens */}
      {ordered.map(({ color, idx, pos, x, y, r }) => {
        const isMovable = isMovableTok(color, idx);
        const isCurrent = currentColor === color;
        return (
          <g
            key={color + idx}
            onClick={() => isMovable && onTokenClick(color, idx)}
            style={{ cursor: isMovable ? "pointer" : "default" }}
          >
            {/* halo marking every token belonging to the player whose turn it is */}
            {isCurrent && (
              <circle cx={x} cy={y} r={r + 6} fill="none" stroke={COLOR_HEX[color]}
                strokeWidth={2} opacity={0.55} />
            )}
            {/* larger, high-contrast pulsing ring + glow for tokens that can actually move */}
            {isMovable && (
              <>
                <circle cx={x} cy={y} r={r + 9} fill="none" stroke="#ffffff" strokeWidth={3}
                  filter="url(#tokenGlow)">
                  <animate attributeName="r" values={`${r+7};${r+12};${r+7}`} dur="0.9s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="1;0.35;1" dur="0.9s" repeatCount="indefinite" />
                </circle>
                <circle cx={x} cy={y} r={r + 4} fill="none" stroke="#20242c" strokeWidth={1.5} opacity={0.6} />
                {/* invisible larger hit target so it's easy to tap even when clustered */}
                <circle cx={x} cy={y} r={r + 10} fill="transparent" />
              </>
            )}
            <TokenGlyph x={x} y={y} r={r} color={color} />
          </g>
        );
      })}

      {/* the currently-animating token, hopping cell-to-cell on top of everything */}
      {animating && animPixel && (
        <g className="anim-token">
          <TokenGlyph x={animPixel.x} y={animPixel.y} r={13} color={animating.color} />
        </g>
      )}

      {/* capture burst */}
      {burst && (
        <g key={burst.id}>
          <circle cx={burst.x} cy={burst.y} r={2} fill="#ffffff">
            <animate attributeName="r" values="2;24" dur="0.6s" fill="freeze" />
            <animate attributeName="opacity" values="0.9;0" dur="0.6s" fill="freeze" />
          </circle>
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (Math.PI / 4) * i;
            const x2 = burst.x + Math.cos(a) * 20, y2 = burst.y + Math.sin(a) * 20;
            return (
              <line key={i} x1={burst.x} y1={burst.y} x2={x2} y2={y2}
                stroke="#ffffff" strokeWidth={3} strokeLinecap="round" opacity={0.9}>
                <animate attributeName="opacity" values="0.9;0" dur="0.6s" fill="freeze" />
              </line>
            );
          })}
        </g>
      )}
    </svg>
  );
}

/* =========================================================================
   Setup screen
   ========================================================================= */

function MiniToken({ color }) {
  return (
    <svg width={22} height={22} viewBox="0 0 22 22">
      <defs>
        <radialGradient id={`mini-${color}`} cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor={COLOR_LIGHT[color]} />
          <stop offset="65%" stopColor={COLOR_HEX[color]} />
          <stop offset="100%" stopColor={COLOR_DARK[color]} />
        </radialGradient>
      </defs>
      <circle cx={11} cy={11} r={9.5} fill={`url(#mini-${color})`} stroke={COLOR_DARK[color]} strokeWidth={1.5} />
      <circle cx={8.3} cy={7.6} r={2.6} fill="#fff" opacity={0.6} />
    </svg>
  );
}

function SetupScreen({ onStart }) {
  const [mode, setMode] = useState(4);

  const activeColors = mode === 4 ? ["red", "green", "yellow", "blue"] : ["red", "yellow"];

  return (
    <div className="ludo-setup-wrap">
      <div className="ludo-setup-card">
        <div className="ludo-logo">
          <span style={{ color: COLOR_HEX.red }}>L</span>
          <span style={{ color: COLOR_HEX.green }}>U</span>
          <span style={{ color: COLOR_HEX.yellow }}>D</span>
          <span style={{ color: COLOR_HEX.blue }}>O</span>
        </div>
        <div className="ludo-setup-sub">Roll. Race. Reach home first.</div>

        <div className="ludo-section-label">PLAYERS</div>
        <div className="ludo-mode-row">
          {[2, 4].map((n) => (
            <button key={n} onClick={() => setMode(n)}
              className={"ludo-mode-btn" + (mode === n ? " active" : "")}>
              {n} Players
            </button>
          ))}
        </div>

        <div className="ludo-section-label">TOKENS</div>
        <div className="ludo-chip-row">
          {activeColors.map((c) => (
            <div key={c} className="ludo-player-chip">
              <MiniToken color={c} />
              {DEFAULT_NAMES[c]}
            </div>
          ))}
        </div>

        <button className="ludo-play-btn" onClick={() => onStart(activeColors)}>
          Start Game
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
   Confetti (victory screen)
   ========================================================================= */

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 30 }).map((_, i) => ({
        id: i,
        left: Math.random() * 100,
        color: [COLOR_HEX.red, COLOR_HEX.green, COLOR_HEX.yellow, COLOR_HEX.blue][i % 4],
        delay: Math.random() * 0.5,
        duration: 2 + Math.random() * 1.3,
        rotate: Math.random() * 360,
      })),
    []
  );
  return (
    <div className="ludo-confetti-wrap" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="ludo-confetti-piece"
          style={{
            left: p.left + "%",
            background: p.color,
            animationDelay: p.delay + "s",
            animationDuration: p.duration + "s",
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

/* =========================================================================
   Main game
   ========================================================================= */

function emptyTokens() {
  return { red: [-1,-1,-1,-1], green: [-1,-1,-1,-1], yellow: [-1,-1,-1,-1], blue: [-1,-1,-1,-1] };
}

export default function LudoGame() {
  const [phase, setPhase] = useState("setup"); // setup | playing | over
  const [activeColors, setActiveColors] = useState(["red","green","yellow","blue"]);
  const [tokens, setTokens] = useState(emptyTokens());
  const [turnIdx, setTurnIdx] = useState(0);
  const [dice, setDice] = useState(1);
  const [rolling, setRolling] = useState(false);
  const [consecSix, setConsecSix] = useState(0);
  const [movable, setMovable] = useState(null); // {color, indices}
  const [message, setMessage] = useState("Roll the dice to begin.");
  const [winner, setWinner] = useState(null);
  const [anim, setAnim] = useState(null); // {color, idx, pos, steps, stepIndex, newPos, diceVal}
  const [burst, setBurst] = useState(null); // {x, y, id}
  const rollLock = useRef(false);

  const currentColor = activeColors[turnIdx];

  const startGame = (colors) => {
    setActiveColors(colors);
    setTokens(emptyTokens());
    setTurnIdx(0);
    setDice(1);
    setConsecSix(0);
    setMovable(null);
    setWinner(null);
    setAnim(null);
    setBurst(null);
    setMessage(`${DEFAULT_NAMES[colors[0]]}'s turn — roll the dice.`);
    setPhase("playing");
  };

  const advanceTurn = useCallback(() => {
    setMovable(null);
    setConsecSix(0);
    setTurnIdx((t) => {
      const next = (t + 1) % activeColors.length;
      setMessage(`${DEFAULT_NAMES[activeColors[next]]}'s turn — roll the dice.`);
      return next;
    });
  }, [activeColors]);

  const computeMovable = (color, diceVal, tk) =>
    tk[color]
      .map((pos, i) => ({ i, pos }))
      .filter(({ pos }) => pos !== 56 && ((pos === -1 && diceVal === 6) || (pos >= 0 && pos + diceVal <= 56)))
      .map(({ i }) => i);

  // Commits the actual game-state change once the hop animation finishes:
  // applies the new position, resolves captures, and hands off the turn.
  const commitMove = useCallback((a) => {
    const { color, idx: tokenIdx, newPos, diceVal } = a;
    setTokens((prev) => {
      const tk = { red: [...prev.red], green: [...prev.green], yellow: [...prev.yellow], blue: [...prev.blue] };
      tk[color][tokenIdx] = newPos;

      let captured = false;
      let captureCell = null;
      if (newPos <= 50) {
        const g = globalIndexOf(color, newPos);
        if (!SAFE.has(g)) {
          for (const other of ALL_COLORS) {
            if (other === color) continue;
            tk[other] = tk[other].map((p) => {
              if (p >= 0 && p <= 50 && globalIndexOf(other, p) === g) {
                captured = true;
                captureCell = cellPixel(PATH[g]);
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
        setAnim(null);
        if (captured && captureCell) {
          const id = Math.random().toString(36).slice(2);
          setBurst({ ...captureCell, id });
          setTimeout(() => setBurst((b) => (b && b.id === id ? null : b)), 650);
        }
        if (finishedAll) {
          setWinner(color);
          setPhase("over");
          setMessage(`${DEFAULT_NAMES[color]} wins! 🏆`);
          return;
        }
        let msg = `${DEFAULT_NAMES[color]} moved.`;
        if (captured) msg = `${DEFAULT_NAMES[color]} sent an opponent token home!`;
        if (reachedHome) msg = `${DEFAULT_NAMES[color]} got a token home!`;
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
  }, [advanceTurn]);

  // Starts a token hopping cell-by-cell toward its destination; commitMove
  // is called automatically once the hop sequence finishes (see effect below).
  const doMove = useCallback((color, tokenIdx, diceVal) => {
    setMovable(null);
    setTokens((prevTokens) => {
      const oldPos = prevTokens[color][tokenIdx];
      const newPos = oldPos === -1 ? 0 : oldPos + diceVal;
      const steps = oldPos === -1 ? [0] : Array.from({ length: diceVal }, (_, i) => oldPos + i + 1);
      setAnim({ color, idx: tokenIdx, pos: steps[0], steps, stepIndex: 0, newPos, diceVal });
      return prevTokens; // token stays put in state until the hop finishes
    });
  }, []);

  // Steps the animating token through its hop sequence.
  useEffect(() => {
    if (!anim) return;
    const stepDelay = REDUCED_MOTION ? 35 : 190;
    const finalPause = REDUCED_MOTION ? 20 : 120;

    if (anim.stepIndex >= anim.steps.length - 1) {
      const t = setTimeout(() => commitMove(anim), finalPause);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setAnim((a) => {
        if (!a) return a;
        const nextIdx = a.stepIndex + 1;
        return { ...a, stepIndex: nextIdx, pos: a.steps[nextIdx] };
      });
    }, stepDelay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim && anim.stepIndex, anim && anim.color, anim && anim.idx]);

  const resolveRoll = (value) => {
    const color = currentColor;

    if (value === 6) {
      const nextSix = consecSix + 1;
      if (nextSix >= 3) {
        setConsecSix(0);
        setMessage(`Three 6's in a row — ${DEFAULT_NAMES[color]}'s turn is forfeited!`);
        advanceTurn();
        return;
      }
      setConsecSix(nextSix);
    } else {
      setConsecSix(0);
    }

    const opts = computeMovable(color, value, tokens);
    if (opts.length === 0) {
      setMessage(`${DEFAULT_NAMES[color]} rolled ${value} — no moves available.`);
      if (value === 6) {
        setMessage((m) => m + " Roll again!");
      } else {
        advanceTurn();
      }
      return;
    }
    if (opts.length === 1) {
      setMessage(`${DEFAULT_NAMES[color]} rolled ${value}.`);
      doMove(color, opts[0], value);
      return;
    }
    setMessage(`${DEFAULT_NAMES[color]} rolled ${value} — choose a token to move.`);
    setMovable({ color, indices: opts });
  };

  const handleTokenClick = (color, idx) => {
    if (!movable || movable.color !== color || !movable.indices.includes(idx)) return;
    const d = dice;
    setMovable(null);
    doMove(color, idx, d);
  };

  const rollDice = () => {
    if (rollLock.current || rolling || movable || anim || phase !== "playing") return;
    rollLock.current = true;
    setRolling(true);
    const tumbleTime = REDUCED_MOTION ? 90 : 620;
    setTimeout(() => {
      const final = 1 + Math.floor(Math.random() * 6);
      setDice(final);
      setRolling(false);
      rollLock.current = false;
      resolveRoll(final);
    }, tumbleTime);
  };

  const resetGame = () => setPhase("setup");

  if (phase === "setup") {
    return (
      <div className="ludo-app">
        <GlobalStyle />
        <SetupScreen onStart={startGame} />
      </div>
    );
  }

  return (
    <div className="ludo-app">
      <GlobalStyle />
      <div className="ludo-play-wrap">
        <div className="ludo-header">
          <div className="ludo-logo-small">
            <span style={{ color: COLOR_HEX.red }}>L</span>
            <span style={{ color: COLOR_HEX.green }}>U</span>
            <span style={{ color: COLOR_HEX.yellow }}>D</span>
            <span style={{ color: COLOR_HEX.blue }}>O</span>
          </div>
          <button className="ludo-new-game-btn" onClick={resetGame}>New Game</button>
        </div>

        <div className="ludo-main-row">
          <div className="ludo-board-wrap">
            <Board
              tokens={tokens}
              movable={movable}
              onTokenClick={handleTokenClick}
              activeColors={activeColors}
              currentColor={currentColor}
              animating={anim}
              burst={burst}
            />
          </div>

          <div className="ludo-side-panel">
            <div className="ludo-turn-card" style={{ "--turn-color": COLOR_HEX[currentColor] }}>
              <div className="ludo-turn-dot" style={{ background: COLOR_HEX[currentColor] }} />
              <div>
                <div className="ludo-turn-label">Current turn</div>
                <div className="ludo-turn-name">{DEFAULT_NAMES[currentColor]}</div>
              </div>
            </div>

            <div className="ludo-dice-wrap">
              <Dice
                value={dice}
                rolling={rolling}
                disabled={rolling || !!movable || !!anim || phase !== "playing"}
                onRoll={rollDice}
                accent={COLOR_HEX[currentColor]}
              />
              <div className="ludo-dice-hint">
                {movable ? "Tap a glowing token" : anim ? "Moving…" : "Tap to roll"}
              </div>
            </div>

            <div className="ludo-message">{message}</div>

            <div className="ludo-players-list">
              {activeColors.map((c) => {
                const finished = tokens[c].filter((p) => p === 56).length;
                return (
                  <div key={c} className={"ludo-player-row" + (c === currentColor ? " active" : "")}
                    style={{ "--row-color": COLOR_HEX[c] }}>
                    <MiniToken color={c} />
                    <span className="ludo-player-name">{DEFAULT_NAMES[c]}</span>
                    <span className="ludo-player-progress">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <span key={i} className={"ludo-progress-dot" + (i < finished ? " filled" : "")}
                          style={{ "--dot-color": COLOR_HEX[c] }} />
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {phase === "over" && winner && (
        <div className="ludo-overlay">
          <div className="ludo-winner-card">
            <Confetti />
            <div className="ludo-trophy">🏆</div>
            <div className="ludo-winner-name" style={{ color: COLOR_HEX[winner] }}>
              {DEFAULT_NAMES[winner]} wins!
            </div>
            <button className="ludo-play-btn" onClick={resetGame}>Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   Styles
   ========================================================================= */

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Nunito:wght@400;600;700;800&display=swap');
      * { box-sizing: border-box; }

      .ludo-app {
        min-height: 100vh; width: 100%;
        background: radial-gradient(circle at 30% 10%, #1d2748, #0d1226 70%);
        font-family: 'Nunito', sans-serif; color: #f4efe0;
        display: flex; align-items: center; justify-content: center; padding: 20px;
      }

      button { font-family: inherit; }
      button:focus-visible { outline: 2px solid #F0B429; outline-offset: 2px; }

      /* ---------- setup screen ---------- */
      .ludo-setup-wrap { display: flex; align-items: center; justify-content: center; width: 100%; }
      .ludo-setup-card {
        background: linear-gradient(165deg,#1f2a4d,#141b34);
        border: 1px solid #33406e; border-radius: 24px; padding: 40px 36px;
        width: 380px; max-width: 92vw; box-shadow: 0 20px 60px rgba(0,0,0,0.5); text-align: center;
        animation: cardRise 0.45s cubic-bezier(.2,.8,.3,1);
      }
      @keyframes cardRise { from { opacity: 0; transform: translateY(18px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      .ludo-logo { font-family: 'Baloo 2', sans-serif; font-size: 48px; font-weight: 800; letter-spacing: 4px; text-shadow: 0 6px 18px rgba(0,0,0,0.35); }
      .ludo-logo-small { font-family: 'Baloo 2', sans-serif; font-size: 26px; font-weight: 800; letter-spacing: 3px; }
      .ludo-setup-sub { opacity: 0.65; margin: 6px 0 34px; font-size: 14px; }
      .ludo-section-label { font-size: 11px; letter-spacing: 2px; opacity: 0.5; text-align: left; margin-bottom: 10px; font-weight: 700; }
      .ludo-mode-row { display: flex; gap: 12px; margin-bottom: 28px; }
      .ludo-mode-btn {
        flex: 1; padding: 12px 0; border-radius: 12px; border: 1px solid #3a466f;
        background: #1a2242; color: #f4efe0; font-weight: 700; font-size: 14px; cursor: pointer;
        transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
      }
      .ludo-mode-btn:hover { border-color: #F0B429; transform: translateY(-1px); }
      .ludo-mode-btn.active { background: #F0B429; color: #1a1408; border-color: #F0B429; }
      .ludo-chip-row { display: flex; gap: 10px; margin-bottom: 30px; flex-wrap: wrap; }
      .ludo-player-chip {
        display: flex; align-items: center; gap: 8px; background: #1a2242;
        border: 1px solid #3a466f; border-radius: 10px; padding: 7px 12px 7px 8px; font-size: 13px; font-weight: 600;
      }
      .ludo-play-btn {
        width: 100%; padding: 14px 0; border-radius: 14px; border: none;
        background: linear-gradient(155deg,#F0B429,#c98f16); color: #1a1408;
        font-family: 'Baloo 2', sans-serif; font-weight: 700; font-size: 18px; cursor: pointer;
        box-shadow: 0 8px 18px rgba(240,180,41,0.35);
        transition: transform 0.12s ease, box-shadow 0.12s ease;
      }
      .ludo-play-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 24px rgba(240,180,41,0.45); }
      .ludo-play-btn:active { transform: translateY(0); }

      /* ---------- play screen layout ---------- */
      .ludo-play-wrap { width: 100%; max-width: 980px; }
      .ludo-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
      .ludo-new-game-btn {
        padding: 9px 16px; border-radius: 10px; border: 1px solid #3a466f;
        background: #1a2242; color: #f4efe0; font-weight: 700; font-size: 13px; cursor: pointer;
        transition: border-color 0.15s ease, transform 0.1s ease;
      }
      .ludo-new-game-btn:hover { border-color: #F0B429; transform: translateY(-1px); }
      .ludo-main-row { display: flex; gap: 24px; flex-wrap: wrap; align-items: flex-start; justify-content: center; }
      .ludo-board-wrap {
        background: linear-gradient(165deg,#1f2a4d,#141b34); padding: 14px; border-radius: 24px;
        border: 1px solid #33406e; box-shadow: 0 20px 60px rgba(0,0,0,0.45); flex: 0 0 auto;
      }
      .ludo-side-panel { width: 280px; display: flex; flex-direction: column; gap: 16px; }

      @media (max-width: 760px) {
        .ludo-main-row { flex-direction: column; align-items: center; }
        .ludo-side-panel { width: 100%; max-width: 460px; }
      }

      /* ---------- turn card / message / player list ---------- */
      .ludo-turn-card {
        display: flex; align-items: center; gap: 12px; background: linear-gradient(165deg,#1f2a4d,#141b34);
        border: 1px solid #33406e; border-radius: 16px; padding: 14px 16px;
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--turn-color) 25%, transparent);
      }
      .ludo-turn-dot { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; box-shadow: 0 0 0 4px rgba(255,255,255,0.06); }
      .ludo-turn-label { font-size: 11px; opacity: 0.6; letter-spacing: 1px; }
      .ludo-turn-name { font-size: 17px; font-weight: 700; font-family: 'Baloo 2', sans-serif; }

      .ludo-dice-wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 6px 0; }
      .ludo-dice-hint { font-size: 12px; opacity: 0.55; font-weight: 600; letter-spacing: 0.3px; min-height: 14px; }

      .ludo-message {
        background: #141b34; border: 1px solid #33406e; border-radius: 12px; padding: 12px 14px;
        font-size: 13.5px; line-height: 1.4; min-height: 40px;
      }
      .ludo-players-list { display: flex; flex-direction: column; gap: 8px; }
      .ludo-player-row {
        display: flex; align-items: center; gap: 10px; background: #1a2242;
        border-radius: 10px; padding: 9px 12px; font-size: 13px;
        outline: 2px solid transparent; transition: outline-color 0.2s ease, background 0.2s ease;
      }
      .ludo-player-row.active { outline-color: var(--row-color); background: #1e2a52; }
      .ludo-player-name { font-weight: 700; flex: 1; }
      .ludo-player-progress { display: flex; gap: 4px; }
      .ludo-progress-dot {
        width: 9px; height: 9px; border-radius: 50%; display: inline-block;
        border: 1.5px solid var(--dot-color); background: transparent;
      }
      .ludo-progress-dot.filled { background: var(--dot-color); }

      /* ---------- 3D dice ---------- */
      .dice-btn {
        width: 88px; height: 88px; background: transparent; border: none; padding: 0;
        cursor: pointer; perspective: 420px; opacity: 1;
      }
      .dice-btn-disabled { cursor: not-allowed; opacity: 0.55; }
      .dice-scene { width: 100%; height: 100%; position: relative; }
      .dice-cube {
        width: 56px; height: 56px; position: absolute; top: 50%; left: 50%;
        margin: -28px 0 0 -28px; transform-style: preserve-3d;
        transition: transform 0.55s cubic-bezier(.34,1.56,.64,1);
      }
      .dice-cube.rolling { animation: diceTumble 0.55s linear infinite; }
      @keyframes diceTumble {
        0%   { transform: rotateX(0deg) rotateY(0deg); }
        25%  { transform: rotateX(190deg) rotateY(95deg); }
        50%  { transform: rotateX(370deg) rotateY(185deg); }
        75%  { transform: rotateX(550deg) rotateY(280deg); }
        100% { transform: rotateX(730deg) rotateY(370deg); }
      }
      .dice-face {
        position: absolute; width: 56px; height: 56px;
        background: linear-gradient(155deg,#fffdf6,#eee3c8);
        border: 3px solid var(--dice-accent, #F0B429); border-radius: 12px;
        display: grid; grid-template-columns: repeat(3,1fr); grid-template-rows: repeat(3,1fr);
        padding: 9px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.06);
      }
      .pip-cell { display: flex; align-items: center; justify-content: center; }
      .pip { width: 68%; height: 68%; border-radius: 50%; background: #20242c; }
      .dice-shadow {
        position: absolute; left: 50%; bottom: 2px; width: 44px; height: 10px;
        margin-left: -22px; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,0.35), transparent);
      }

      /* ---------- token hop animation ---------- */
      .anim-token circle, .anim-token ellipse {
        transition: cx 0.16s ease, cy 0.16s ease;
      }

      /* ---------- winner overlay ---------- */
      .ludo-overlay {
        position: fixed; inset: 0; background: rgba(6,9,20,0.7);
        display: flex; align-items: center; justify-content: center; z-index: 50;
      }
      .ludo-winner-card {
        position: relative; overflow: hidden;
        background: linear-gradient(165deg,#1f2a4d,#141b34); border: 1px solid #33406e;
        border-radius: 24px; padding: 36px 40px; text-align: center; width: 320px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.6);
        animation: cardRise 0.4s cubic-bezier(.2,.8,.3,1);
      }
      .ludo-trophy { font-size: 44px; animation: trophyBounce 1.1s ease infinite; }
      @keyframes trophyBounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
      .ludo-winner-name { font-family: 'Baloo 2', sans-serif; font-size: 24px; font-weight: 800; margin: 10px 0 24px; }

      .ludo-confetti-wrap { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
      .ludo-confetti-piece {
        position: absolute; top: -12px; width: 8px; height: 14px; opacity: 0.9;
        animation-name: confettiFall; animation-timing-function: ease-in; animation-iteration-count: 1;
      }
      @keyframes confettiFall { to { transform: translateY(420px) rotate(540deg); opacity: 0; } }

      @media (prefers-reduced-motion: reduce) {
        .dice-cube.rolling { animation-duration: 0.12s; }
        .dice-cube { transition-duration: 0.12s; }
        .ludo-confetti-piece { animation-duration: 0.4s !important; }
        .ludo-trophy { animation: none; }
      }
    `}</style>
  );
}
