"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function LoginForm() {
const [username, setUsername] = useState("");
const [password, setPassword] = useState("");
const [error, setError] = useState("");
const [busy, setBusy] = useState(false);
const [showPassword, setShowPassword] = useState(false);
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
<div className="relative mt-1">
<input
type={showPassword ? "text" : "password"}
value={password}
onChange={(e) => setPassword(e.target.value)}
className="w-full rounded-xl bg-white/95 text-ink pl-4 pr-12 py-2.5 font-semibold outline-none focus:ring-2 focus:ring-yellow-400"
placeholder="••••••"
/>
<button
type="button"
onClick={() => setShowPassword((v) => !v)}
aria-label={showPassword ? "Hide password" : "Show password"}
title={showPassword ? "Hide password" : "Show password"}
className="absolute inset-y-0 right-0 flex items-center px-3 rounded-r-xl text-ink/60 hover:text-ink focus-visible:ring-2 focus-visible:ring-yellow-400 outline-none"
>
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
<circle cx="12" cy="12" r="3" />
{showPassword && <path d="M3 3l18 18" />}
</svg>
</button>
</div>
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
