"use client";
import { useRouter } from "next/navigation";

export default function TopBar({ session, connected, onEndGame }) {
const router = useRouter();
async function logout() {
await fetch("/api/logout", { method: "POST" });
router.push("/login");
router.refresh();
}
function handleEndGame() {
if (window.confirm("End the game for everyone and reset the table? This clears all players, teams, and chat.")) {
onEndGame();
}
}
return (
<div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-3 mb-4 sm:mb-6">
<div className="flex items-center gap-2">
<span className="text-xl sm:text-2xl">🎲</span>
<h1 className="font-display text-base sm:text-xl font-extrabold text-outline whitespace-nowrap" style={{ color: "var(--gold-light)" }}>PRIVATE LUDO</h1>
</div>
<div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
<span className={`text-[11px] sm:text-xs font-bold px-2 sm:px-2.5 py-1 rounded-full whitespace-nowrap ${connected ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
{connected ? "● online" : "○ offline"}
</span>
<span className="text-sm font-semibold text-white/70 hidden md:inline">
{session.username}{session.isHost ? " (host)" : ""}
</span>
{session.isHost && onEndGame && (
<button onClick={handleEndGame} className="btn-ghost rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-red-300 border border-red-400/30 whitespace-nowrap">End Game</button>
)}
<button onClick={logout} className="btn-ghost rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap">Log out</button>
</div>
</div>
);
}
