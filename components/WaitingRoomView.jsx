"use client";
import Board from "./Board.jsx";
import { COLOR_HEX, COLOR_NAME, textOn } from "../lib/colors.js";

export default function WaitingRoomView({ game }) {
  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6">
      <section className="panel gold-border rounded-3xl p-5">
        <h2 className="font-display text-lg font-extrabold mb-3" style={{ color: "var(--gold-light)" }}>Board Preview</h2>
        <Board game={game} onTokenClick={() => {}} lastCapture={null} />
      </section>
      <div className="space-y-6">
        <section className="panel gold-border rounded-3xl p-5 text-center">
          <div className="text-4xl mb-2 pulse-soft">⏳</div>
          <p className="font-display font-extrabold text-lg">Waiting for the host…</p>
          <p className="text-white/50 text-sm mt-1">They're setting up the table. Sit tight — grab a seat below.</p>
        </section>
        <section className="panel gold-border rounded-3xl p-5">
          <h3 className="font-display font-extrabold mb-2" style={{ color: "var(--gold-light)" }}>Players</h3>
          <div className="space-y-2">
            {game.players.map((p) => (
              <div key={p.id} className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${p.connected ? "bg-emerald-400" : "bg-white/25"}`} />
                  <span className="font-semibold text-sm">{p.username}</span>
                </div>
                <div className="flex gap-1">
                  {p.colors.map((c) => (
                    <span key={c} style={{ background: COLOR_HEX[c], color: textOn(c) }} className="text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {COLOR_NAME[c]}{p.team ? ` · ${p.team}` : ""}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
