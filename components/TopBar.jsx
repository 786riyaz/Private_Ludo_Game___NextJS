"use client";
import { useRouter } from "next/navigation";

export default function TopBar({ session, connected }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🎲</span>
        <h1 className="font-display text-xl font-extrabold text-outline" style={{ color: "var(--gold-light)" }}>PRIVATE LUDO</h1>
      </div>
      <div className="flex items-center gap-3">
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${connected ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
          {connected ? "● online" : "○ offline"}
        </span>
        <span className="text-sm font-semibold text-white/70 hidden sm:inline">
          {session.username}{session.isHost ? " (host)" : ""}
        </span>
        <button onClick={logout} className="btn-ghost rounded-lg px-3 py-1.5 text-xs font-bold">Log out</button>
      </div>
    </div>
  );
}
