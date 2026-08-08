"use client";
import { useEffect, useMemo, useRef, useState } from "react";

const PIP_LAYOUTS = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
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
const CUBE_TARGET = {
  1: { x: 0, y: 0 }, 6: { x: 0, y: 180 }, 2: { x: 0, y: 270 },
  5: { x: 0, y: 90 }, 3: { x: 270, y: 0 }, 4: { x: 90, y: 0 },
};
const mod360 = (n) => ((n % 360) + 360) % 360;

/**
 * value: last known / server-confirmed face
 * rolling: true while we're waiting on the server to answer — during this
 *   window the cube spins continuously (fast, indefinite) instead of easing
 *   straight to a target, so the player gets instant tactile feedback the
 *   moment they tap, even on a slow connection.
 */
export default function Dice3D({ value, rolling, spinTick, disabled, onRoll, accent = "#F0B429", size = 72, label }) {
  const half = size / 2;
  const faces = useMemo(() => faceDefs(half), [half]);
  const [rot, setRot] = useState({ x: -18, y: -28 });
  const rotRef = useRef(rot);
  const wasRolling = useRef(false);

  // Fast indefinite spin while rolling=true.
  useEffect(() => {
    if (!rolling) { wasRolling.current = false; return; }
    wasRolling.current = true;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last; last = now;
      const cur = rotRef.current;
      const next = { x: cur.x + dt * 0.55, y: cur.y + dt * 0.85 };
      rotRef.current = next;
      setRot(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rolling]);

  // Once the server value lands, ease from wherever we are onto the target face.
  useEffect(() => {
    if (rolling) return;
    if (value == null) return;
    const target = CUBE_TARGET[value] || { x: 0, y: 0 };
    const cur = rotRef.current;
    const dx = mod360(target.x - mod360(cur.x));
    const dy = mod360(target.y - mod360(cur.y));
    const spinsX = wasRolling.current ? 1 : 0;
    const spinsY = wasRolling.current ? 1 : 0;
    const next = { x: cur.x + dx + spinsX * 360, y: cur.y + dy + spinsY * 360 };
    rotRef.current = next;
    setRot(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, rolling, spinTick]);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div style={{ perspective: 520 }}>
        <button
          onClick={onRoll}
          disabled={disabled}
          aria-label="Roll dice"
          className={disabled ? "" : "ring-glow rounded-2xl"}
          style={{
            all: "unset", cursor: disabled ? "not-allowed" : "pointer",
            display: "block", width: size, height: size,
            filter: disabled ? "grayscale(0.35) opacity(0.6)" : "drop-shadow(0 8px 10px rgba(0,0,0,0.4))",
          }}
        >
          <div
            style={{
              width: size, height: size, position: "relative", transformStyle: "preserve-3d",
              transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
              transition: rolling ? "none" : "transform 0.85s cubic-bezier(.2,.85,.28,1.1)",
            }}
          >
            {faces.map((f) => (
              <div
                key={f.value}
                style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(155deg,#fffdf7,#eee2c4)",
                  border: `2.5px solid ${accent}`, borderRadius: size * 0.24,
                  display: "grid", gridTemplateColumns: "repeat(3,1fr)", gridTemplateRows: "repeat(3,1fr)",
                  padding: size * 0.15, gap: 2, transform: f.transform, backfaceVisibility: "hidden",
                  boxShadow: "inset 0 2px 4px rgba(0,0,0,0.18)",
                }}
              >
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} style={{ borderRadius: "50%", background: (PIP_LAYOUTS[f.value] || []).includes(i) ? "#20242c" : "transparent" }} />
                ))}
              </div>
            ))}
          </div>
        </button>
      </div>
      {label && <div className="text-[11px] font-bold text-white/60 uppercase tracking-wide">{label}</div>}
    </div>
  );
}
