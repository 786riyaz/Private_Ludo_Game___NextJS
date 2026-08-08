"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!data.ok) { setError(data.error || "Login failed"); setBusy(false); return; }
      router.push("/room");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel gold-border rounded-3xl p-6 space-y-4">
      <div>
        <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Username</label>
        <input
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full mt-1 rounded-xl bg-white/95 text-ink px-4 py-2.5 font-semibold outline-none focus:ring-2 focus:ring-yellow-400"
          placeholder="e.g. riyaz"
        />
      </div>
      <div>
        <label className="text-xs uppercase tracking-wide text-white/50 font-bold">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full mt-1 rounded-xl bg-white/95 text-ink px-4 py-2.5 font-semibold outline-none focus:ring-2 focus:ring-yellow-400"
          placeholder="••••••"
        />
      </div>
      {error && <p className="text-red-400 text-sm font-semibold">{error}</p>}
      <button
        disabled={busy || !username || !password}
        className="btn-gold w-full rounded-xl py-3 font-display font-extrabold text-lg"
      >
        {busy ? "Signing in…" : "Enter Table"}
      </button>
      <p className="text-center text-white/35 text-xs">Accounts are created by your host — no sign-up here.</p>
    </form>
  );
}
