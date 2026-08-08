"use client";
import { COLOR_HEX, COLOR_NAME, textOn } from "../lib/colors.js";

export default function VictoryScreen({ game, session, onPlayAgain, onBackToConfig }) {
  const winnerColor = game.winners[0];
  const winnerPlayer = game.players.find((p) => p.colors.includes(winnerColor));
  const team = winnerPlayer?.team;
  const durationMs = Date.now() - game.createdAt;
  const mins = Math.floor(durationMs / 60000);
  const secs = Math.floor((durationMs % 60000) / 1000);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div className="panel gold-border rounded-3xl p-8 max-w-md w-full text-center animate-popin">
        <div className="text-6xl mb-3">🏆</div>
        <h2 className="font-display text-3xl font-extrabold text-outline mb-1" style={{ color: "var(--gold-light)" }}>Victory!</h2>
        {winnerColor && (
          <p className="mb-1">
            <span style={{ background: COLOR_HEX[winnerColor], color: textOn(winnerColor) }} className="font-bold px-3 py-1 rounded-full inline-block">
              {COLOR_NAME[winnerColor]}{winnerPlayer ? ` · ${winnerPlayer.username}` : ""}
            </span>
          </p>
        )}
        {team && <p className="text-white/60 text-sm mb-2">Team {team} wins!</p>}
        <p className="text-white/50 text-sm mb-6">Match duration: {mins}m {secs}s</p>
        <div className="flex gap-3">
          {session?.isHost && (
            <button onClick={onPlayAgain} className="btn-gold flex-1 rounded-xl py-3 font-display font-bold">Play Again</button>
          )}
          <button onClick={onBackToConfig} className="btn-ghost flex-1 rounded-xl py-3 font-display font-bold">Back to Lobby</button>
        </div>
      </div>
    </div>
  );
}
