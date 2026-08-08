"use client";
import { COLOR_HEX, COLOR_NAME, textOn } from "../lib/colors.js";

export default function PlayerHUD({ game, currentColor }) {
  return (
    <div className="panel gold-border rounded-3xl p-4">
      <h3 className="font-display font-extrabold mb-2 text-sm" style={{ color: "var(--gold-light)" }}>Players</h3>
      <div className="space-y-1.5">
        {game.players.filter((p) => p.colors.length > 0).map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl px-2.5 py-1.5 bg-white/5">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${p.connected ? "bg-emerald-400" : "bg-white/25"}`} />
              <span className="font-semibold text-sm truncate">{p.username}</span>
              {p.team && <span className="text-[10px] text-white/40 font-bold">·{p.team}</span>}
            </div>
            <div className="flex gap-1 shrink-0">
              {p.colors.map((c) => (
                <span
                  key={c}
                  style={{ background: COLOR_HEX[c], color: textOn(c) }}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${c === currentColor ? "ring-2 ring-white" : ""}`}
                >
                  {COLOR_NAME[c]}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
