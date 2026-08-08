"use client";
import { useState } from "react";
import Board from "./Board.jsx";
import { COLOR_HEX, COLOR_NAME, textOn } from "../lib/colors.js";

const TOGGLES = [
  ["safeZones", "Safe Zones"],
  ["extraTurnOnSix", "Extra Turn on Six"],
  ["threeSixRule", "Three Consecutive Six Rule"],
  ["exactFinish", "Exact Finish Rule"],
  ["blockades", "Blockades"],
  ["autoMove", "Auto Move (single option)"],
  ["sound", "Sound"],
];

function Toggle({ checked, onChange, label }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between w-full px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 transition"
    >
      <span className="text-sm font-semibold text-white/85">{label}</span>
      <span className={`w-10 h-5 rounded-full relative transition ${checked ? "bg-amber-400" : "bg-white/20"}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${checked ? "left-5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function HostPanel({ game, session, actions, startErrors }) {
  const [guestName, setGuestName] = useState("");
  const settings = game.settings;
  const teamMode = settings.teamMode;

  const teamOptions = {
    "2teams": ["A", "B"],
    "3teams": ["A", "B", "C"],
    "4teams": ["A", "B", "C", "D"],
    custom: ["A", "B", "C", "D"],
  }[teamMode] || [];

  const assignedColors = new Set(game.players.flatMap((p) => p.colors));

  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-6">
      <div className="space-y-6">
        <section className="panel gold-border rounded-3xl p-5">
          <h2 className="font-display text-xl font-extrabold mb-3" style={{ color: "var(--gold-light)" }}>Match Configuration</h2>

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Number of Players</label>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <button
                    key={n}
                    onClick={() => actions.updateSettings({ playerCount: n })}
                    className={`w-9 h-9 rounded-full font-display font-bold border-2 transition ${settings.playerCount === n ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/70 hover:bg-white/10"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Game Mode</label>
              <div className="flex gap-2 mt-1.5">
                {["classic", "quick"].map((m) => (
                  <button
                    key={m}
                    onClick={() => actions.updateSettings({ mode: m })}
                    className={`px-4 py-2 rounded-xl font-bold text-sm capitalize border-2 transition ${settings.mode === m ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/70 hover:bg-white/10"}`}
                  >
                    {m === "classic" ? "Classic" : "Quick Start"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Team Mode</label>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {[["individual", "Individual"], ["2teams", "2 Teams"], ["3teams", "3 Teams"], ["4teams", "4 Teams"], ["custom", "Custom"]].map(([v, l]) => (
                <button
                  key={v}
                  onClick={() => actions.updateSettings({ teamMode: v })}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs border-2 transition ${teamMode === v ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/70 hover:bg-white/10"}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2">
            <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Turn Timer</label>
            <div className="flex gap-2 mt-1.5">
              {[0, 15, 30, 60].map((s) => (
                <button
                  key={s}
                  onClick={() => actions.updateSettings({ turnTimerSec: s })}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs border-2 transition ${settings.turnTimerSec === s ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/70 hover:bg-white/10"}`}
                >
                  {s === 0 ? "Off" : `${s}s`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2 mt-4">
            {TOGGLES.map(([key, label]) => (
              <Toggle key={key} checked={!!settings[key]} onChange={(v) => actions.updateSettings({ [key]: v })} label={label} />
            ))}
          </div>
        </section>

        <section className="panel gold-border rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-extrabold" style={{ color: "var(--gold-light)" }}>Player Assignment</h2>
            <div className="flex gap-2">
              <input
                value={guestName} onChange={(e) => setGuestName(e.target.value)}
                placeholder="Local guest name" className="rounded-lg bg-white/95 text-ink text-sm px-2.5 py-1.5 font-semibold w-36"
              />
              <button
                onClick={() => { actions.addLocalGuest(guestName || `Guest ${game.players.length + 1}`); setGuestName(""); }}
                className="btn-ghost rounded-lg px-3 py-1.5 text-sm font-bold"
              >+ Local Seat</button>
            </div>
          </div>

          <div className="space-y-2">
            {game.players.map((p) => (
              <div key={p.id} className="rounded-xl bg-white/5 p-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${p.connected ? "bg-emerald-400" : "bg-white/25"}`} />
                    <span className="font-bold">{p.username}</span>
                    {p.isLocal && <span className="text-[10px] uppercase font-bold bg-white/10 px-1.5 py-0.5 rounded">local</span>}
                    {!p.connected && !p.isLocal && <span className="text-[10px] uppercase font-bold text-white/40">offline</span>}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {p.colors.map((c) => (
                      <button key={c} onClick={() => actions.assignPlayer({ targetUsername: p.username, removeColor: c })}
                        style={{ background: COLOR_HEX[c], color: textOn(c) }}
                        className="text-[11px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
                        {COLOR_NAME[c]} ✕
                      </button>
                    ))}
                    {game.layout.colors.filter((c) => !assignedColors.has(c)).map((c) => (
                      <button key={c} onClick={() => actions.assignPlayer({ targetUsername: p.username, addColor: c })}
                        className="text-[11px] font-bold px-2 py-1 rounded-full border-2 border-dashed opacity-80 hover:opacity-100"
                        style={{ borderColor: COLOR_HEX[c], color: COLOR_HEX[c] }}>
                        + {COLOR_NAME[c]}
                      </button>
                    ))}
                  </div>
                </div>
                {teamOptions.length > 0 && p.colors.length > 0 && (
                  <div className="flex gap-1.5 mt-2">
                    {teamOptions.map((t) => (
                      <button key={t} onClick={() => actions.assignPlayer({ targetUsername: p.username, team: t })}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border-2 ${p.team === t ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/60"}`}>
                        Team {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {game.players.length === 0 && <p className="text-white/40 text-sm">Waiting for players to log in…</p>}
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section className="panel gold-border rounded-3xl p-5">
          <h2 className="font-display text-lg font-extrabold mb-3" style={{ color: "var(--gold-light)" }}>Board Preview</h2>
          <Board game={game} onTokenClick={() => {}} lastCapture={null} />
        </section>

        <section className="panel gold-border rounded-3xl p-5">
          <h2 className="font-display text-lg font-extrabold mb-2" style={{ color: "var(--gold-light)" }}>Turn Order Preview</h2>
          <ol className="flex flex-wrap gap-2">
            {game.layout.colors.map((c, i) => (
              <li key={c} style={{ background: COLOR_HEX[c], color: textOn(c) }} className="text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                <span className="opacity-70">{i + 1}.</span> {COLOR_NAME[c]}
              </li>
            ))}
          </ol>
        </section>

        {startErrors?.length > 0 && (
          <section className="rounded-2xl border-2 border-red-400/50 bg-red-500/10 p-4">
            <p className="font-bold text-red-300 text-sm mb-1">Can't start yet:</p>
            <ul className="list-disc list-inside text-red-200/90 text-xs space-y-0.5">
              {startErrors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </section>
        )}

        <button onClick={actions.startMatch} className="btn-gold w-full rounded-2xl py-4 font-display font-extrabold text-xl">
          Start Match
        </button>
      </div>
    </div>
  );
}
