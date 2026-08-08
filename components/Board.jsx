"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CELL, SQUARE_PATH, SQUARE_QUAD, SQUARE_BASE_SLOTS, radialGeometry,
} from "../lib/gameEngine.js";
import { buildRenderTokens, boardViewBox, squareCellPixel, SQUARE_BOARD_SIZE, buildCaptureWaypoints } from "../lib/boardGeometry.js";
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

function TokenGlyph({ t, color, size, movable, isCurrent, onClick, speedMs }) {
  const hex = COLOR_HEX[color], light = COLOR_LIGHT[color], dark = COLOR_DARK[color];
  const gid = `tok-${color}-${t.idx}`;
  return (
    <g
      transform={`translate(${t.x},${t.y})`}
      style={{ transition: `transform ${speedMs}ms cubic-bezier(.25,.85,.35,1.15)`, cursor: movable ? "pointer" : "default" }}
      onClick={movable ? onClick : undefined}
    >
      {movable && (
        <circle r={size * 0.92} fill="none" stroke="#fff7d6" strokeWidth={2.5} opacity={0.85}>
          <animate attributeName="r" values={`${size * 0.75};${size * 1.05};${size * 0.75}`} dur="1s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0.25;0.9" dur="1s" repeatCount="indefinite" />
        </circle>
      )}
      <g className={movable ? "animate-floaty" : ""} style={{ transformOrigin: "center" }}>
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

function CaptureGhost({ color, idx, waypoints, step, size }) {
  const wp = waypoints[Math.min(step, waypoints.length - 1)];
  const stepDur = waypoints._stepDur || 90;
  return (
    <g
      transform={`translate(${wp.x},${wp.y})`}
      style={{ transition: `transform ${stepDur}ms linear`, pointerEvents: "none" }}
      opacity={0.96}
    >
      <ellipse cx={0} cy={size * 0.62} rx={size * 0.55} ry={size * 0.17} fill="rgba(0,0,0,0.3)" />
      <circle r={size * 0.56} fill={COLOR_LIGHT[color]} stroke={COLOR_DARK[color]} strokeWidth={2} opacity={0.92} />
      <circle r={size * 0.56} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} />
    </g>
  );
}

function SquareBoard({ game, movable, onTokenClick, tokens, speedMs, burst, ghosts }) {
  const activeColors = game.layout.colors;
  const activeSet = new Set(activeColors);
  const cx = SQUARE_BOARD_SIZE / 2, cy = cx;

  return (
    <svg viewBox={boardViewBox(game.layout)} className="w-full h-full select-none">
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
        <CaptureGhost key={g.id} color={g.color} idx={g.idx} waypoints={g.waypoints} step={g.step} size={CELL * 0.4} />
      ))}
    </svg>
  );
}

function RadialBoard({ game, movable, onTokenClick, tokens, speedMs, burst, ghosts }) {
  const geo = useMemo(() => radialGeometry(game.layout.n), [game.layout.n]);
  const ringGlobal = [];
  for (let g = 0; g < geo.ringLen; g++) ringGlobal.push(g);
  const safeSet = geo.safe;

  return (
    <svg viewBox={boardViewBox(game.layout)} className="w-full h-full select-none">
      <defs>
        <radialGradient id="radialBg" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#182a4d" />
          <stop offset="100%" stopColor="#0a1425" />
        </radialGradient>
      </defs>
      <circle cx={0} cy={0} r={geo.rBase + CELL * 2.4} fill="url(#radialBg)" />

      {/* base wedges — wide at the rim, tapering to a point at the ring,
          exactly like the classic board's colored corner squares but bent
          into a pie slice. Drawn first so everything else layers on top. */}
      {game.layout.colors.map((color, i) => {
        const pts = geo.armTrianglePoints(i);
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
              points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
              fill={`url(#${gid})`} stroke="#fff" strokeOpacity={0.3} strokeWidth={2}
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
          <circle key={`box-${color}`} cx={p.x} cy={p.y} r={CELL * 1.55} fill="#fbf7ec"
            stroke={COLOR_HEX[color]} strokeWidth={2} opacity={0.96}
            style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.25))" }} />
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

      {/* player color labels around the rim */}
      {game.layout.colors.map((color, i) => {
        const p = geo.labelPixel(i);
        return (
          <text key={`label-${color}`} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle"
            fontSize={CELL * 0.34} fontWeight={800} fill={COLOR_HEX[color]} opacity={0.85}
            style={{ fontFamily: "'Baloo 2', system-ui, sans-serif" }}>
            {COLOR_NAME[color]}
          </text>
        );
      })}

      {/* ring track backdrop (donut) so the path reads as one continuous lane */}
      <circle cx={0} cy={0} r={geo.rRing} fill="none" stroke="#111d38" strokeWidth={geo.ringBandWidth} opacity={0.9} />
      <circle cx={0} cy={0} r={geo.rRing} fill="none" stroke="#2a3c66" strokeWidth={1.5} opacity={0.6} />

      {/* home stretch lanes — lead INWARD from the ring to the hub (that's
          where "home"/finish is), drawn on top of the ring band so each
          lane visibly emerges from the track and runs to the center,
          mirroring the square board's solid colored strip */}
      {game.layout.colors.map((color, i) => {
        const outer = geo.homeCellPixel(i, 0);
        const inner = geo.homeCellPixel(i, 5);
        return (
          <g key={`home-${color}`}>
            <line x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y}
              stroke={COLOR_HEX[color]} strokeWidth={CELL * 0.6} strokeLinecap="round" />
            {Array.from({ length: 6 }).map((_, k) => {
              const p = geo.homeCellPixel(i, k);
              return <circle key={k} cx={p.x} cy={p.y} r={CELL * 0.22} fill={COLOR_HEX[color]} stroke="#fff" strokeOpacity={0.45} strokeWidth={1} />;
            })}
          </g>
        );
      })}

      {/* ring cells */}
      {ringGlobal.map((g) => {
        const p = geo.ringCellPixel(g);
        const safe = safeSet.has(g);
        return (
          <g key={g}>
            <circle cx={p.x} cy={p.y} r={CELL * 0.3} fill="#fbf7ec" stroke="#d8cfb5" strokeWidth={1} />
            {safe && <Star x={p.x} y={p.y} size={7} fill="#e8c766" />}
          </g>
        );
      })}

      {/* hub — the actual "home" tokens are heading toward */}
      <circle cx={0} cy={0} r={geo.rHub} fill="#151f38" stroke="#f0b429" strokeOpacity={0.5} strokeWidth={2.5} />
      <circle cx={0} cy={0} r={geo.rHub * 0.55} fill="#f0b429" opacity={0.9} />
      <circle cx={0} cy={0} r={geo.rHub * 0.55} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.5} />

      {burst && <CaptureBurst x={burst.x} y={burst.y} />}

      {tokens.filter((t) => t.kind !== "finished").map((t) => (
        <TokenGlyph
          key={`${t.color}-${t.idx}`} t={t} color={t.color} size={CELL * 0.42}
          movable={movable && movable.color === t.color && movable.indices.includes(t.idx)}
          onClick={() => onTokenClick(t.idx)} speedMs={speedMs}
        />
      ))}

      {ghosts.map((g) => (
        <CaptureGhost key={g.id} color={g.color} idx={g.idx} waypoints={g.waypoints} step={g.step} size={CELL * 0.42} />
      ))}
    </svg>
  );
}

export default function Board({ game, movableColor, movableIndices, onTokenClick, lastCapture }) {
  const allTokens = useMemo(() => buildRenderTokens(game), [game]);
  const movable = movableColor ? { color: movableColor, indices: movableIndices || [] } : null;
  const speedMs = { slow: 900, normal: 550, fast: 300 }[game.settings.animationSpeed] || 550;

  const [burst, setBurst] = useState(null);
  const [ghosts, setGhosts] = useState([]); // [{id, color, idx, waypoints, step}]
  const timersRef = useRef([]);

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
        const stepDur = Math.max(45, Math.min(110, 700 / waypoints.length));
        waypoints._stepDur = stepDur;
        return { id: `${lastCapture.at}-${c.color}-${c.idx}`, color: c.color, idx: c.idx, waypoints, step: 0 };
      });
    if (!newGhosts.length) return;
    setGhosts((prev) => [...prev, ...newGhosts]);

    newGhosts.forEach((g) => {
      const stepDur = g.waypoints._stepDur;
      for (let s = 1; s < g.waypoints.length; s++) {
        const t = setTimeout(() => {
          setGhosts((prev) => prev.map((x) => (x.id === g.id ? { ...x, step: s } : x)));
        }, s * stepDur);
        timersRef.current.push(t);
      }
      const doneT = setTimeout(() => {
        setGhosts((prev) => prev.filter((x) => x.id !== g.id));
      }, g.waypoints.length * stepDur + 80);
      timersRef.current.push(doneT);
    });

    return () => { timersRef.current.forEach(clearTimeout); timersRef.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastCapture]);

  const activeGhostKeys = useMemo(() => new Set(ghosts.map((g) => `${g.color}-${g.idx}`)), [ghosts]);
  const tokens = useMemo(() => allTokens.filter((t) => !activeGhostKeys.has(`${t.color}-${t.idx}`)), [allTokens, activeGhostKeys]);

  const Cmp = game.layout.mode === "square" ? SquareBoard : RadialBoard;
  return (
    <div className="w-full aspect-square max-w-[640px] mx-auto gold-border rounded-3xl p-2 bg-[#0a1425]">
      <Cmp game={game} movable={movable} onTokenClick={onTokenClick} tokens={tokens} speedMs={speedMs} burst={burst} ghosts={ghosts} />
    </div>
  );
}
