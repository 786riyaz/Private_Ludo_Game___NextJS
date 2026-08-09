"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "../../hooks/useSocket.js";
import Board from "../../components/Board.jsx";
import Dice3D from "../../components/Dice3D.jsx";
import PlayerHUD from "../../components/PlayerHUD.jsx";
import TopBar from "../../components/TopBar.jsx";
import Chat, { ReactionBar, ReactionFeed } from "../../components/Chat.jsx";
import VictoryScreen from "../../components/VictoryScreen.jsx";
import { COLOR_HEX, COLOR_NAME, textOn } from "../../lib/colors.js";
import { unlockAudio, playDiceShuffle, playMove, playCapture, playSafe, playVictory } from "../../lib/sound.js";

const MIN_SHUFFLE_MS = 1000;

export default function GamePage() {
const router = useRouter();
const {
connected, session, game, diceEvent, chatLog, reactionFeed, typingUsers,
rollDice, moveToken, sendChat, setTyping, sendReaction, playAgain, endGame,
} = useSocket();
const [rolling, setRolling] = useState(false);
const [autoPlay, setAutoPlay] = useState(false);
const rollStartRef = useRef(0);
const settleTimerRef = useRef(null);
const autoRollTimerRef = useRef(null);
const prevGameRef = useRef(null);
const wonSoundPlayed = useRef(false);

useEffect(() => {
if (game && game.status === "configuring") router.push("/room");
}, [game, router]);

// Dice must visibly shuffle for at least MIN_SHUFFLE_MS even if the
// server answers instantly — otherwise on a fast connection it can
// "start and stop immediately" with no sense of a roll happening.
useEffect(() => {
if (!diceEvent) return;
const elapsed = performance.now() - rollStartRef.current;
const remaining = Math.max(0, MIN_SHUFFLE_MS - elapsed);
clearTimeout(settleTimerRef.current);
settleTimerRef.current = setTimeout(() => setRolling(false), remaining);
return () => clearTimeout(settleTimerRef.current);
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [diceEvent]);

// Sound effects, driven by diffing the previous vs. new authoritative
// state rather than guessing client-side — so remote players hear the
// right sound too, not just whoever clicked roll/move.
useEffect(() => {
const prev = prevGameRef.current;
if (prev && game && game.status === "playing") {
const soundOn = !!game.settings.sound;
const capturedNow = game.lastCapture && (!prev.lastCapture || game.lastCapture.at !== prev.lastCapture.at);
if (capturedNow) {
playCapture(soundOn);
} else {
let moved = false;
let safeLanded = false;
game.layout.colors.forEach((color) => {
const prevArr = prev.tokens[color] || [];
const curArr = (game.tokens[color] || []);
curArr.forEach((pos, idx) => {
if (prevArr[idx] === pos) return;
moved = true;
if (pos >= 0 && pos <= game.layout.ringLen - 2) {
const g = (game.layout.startOffset[color] + pos) % game.layout.ringLen;
if (g % 13 === 8) safeLanded = true; // the mid-arm safe star; skip the trivial "just left base" one
}
});
});
if (safeLanded) playSafe(soundOn);
else if (moved) playMove(soundOn);
}
}
prevGameRef.current = game;
}, [game]);

useEffect(() => {
if (game?.status === "finished" && !wonSoundPlayed.current) {
wonSoundPlayed.current = true;
playVictory(!!game.settings.sound);
}
if (game?.status !== "finished") wonSoundPlayed.current = false;
}, [game]);

const currentColor = game?.turn?.order?.[game.turn.colorIndex];
const myPlayer = useMemo(() => game?.players.find((p) => p.username === session?.username), [game, session]);
const currentPlayer = useMemo(() => game?.players.find((p) => p.colors.includes(currentColor)), [game, currentColor]);
const controlsCurrent = useMemo(() => {
if (!game || !currentColor || !myPlayer) return false;
if (myPlayer.colors.includes(currentColor)) return true;
if (session?.isHost) {
const owner = game.players.find((p) => p.colors.includes(currentColor));
if (owner?.isLocal) return true;
}
return false;
}, [game, currentColor, myPlayer, session]);

const canRoll = useMemo(
() => !!game && controlsCurrent && game.turn.rolled === null && game.status === "playing",
[game, controlsCurrent]
);

// "Auto" toggle: rolls for the player the instant it's their turn. The
// server's own autoMove setting (host-controlled) still decides whether
// an equivalent-outcome move resolves itself afterward — this only
// automates the tap on the dice, never the choice when one genuinely
// exists (the player still picks in that case).
useEffect(() => {
if (!autoPlay || !canRoll || rolling) return;
clearTimeout(autoRollTimerRef.current);
autoRollTimerRef.current = setTimeout(() => { handleRoll(); }, 600);
return () => clearTimeout(autoRollTimerRef.current);
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [autoPlay, canRoll, rolling]);

if (!game || !session) {
return (
<main className="min-h-screen flex items-center justify-center">
<p className="text-white/60 font-semibold">Loading table…</p>
</main>
);
}

const movableColor = game.turn.rolled !== null ? currentColor : null;

function handleRoll() {
if (!canRoll) return;
unlockAudio();
playDiceShuffle(!!game.settings.sound);
rollStartRef.current = performance.now();
setRolling(true);
rollDice();
}

return (
<main className="min-h-screen px-3 sm:px-4 py-4 sm:py-6 max-w-7xl mx-auto pb-24">
<TopBar session={session} connected={connected} onEndGame={endGame} />

<div className="grid lg:grid-cols-[260px_1fr_300px] gap-4 lg:gap-6">
<div className="space-y-3 sm:space-y-4 order-2 lg:order-1">
<PlayerHUD game={game} currentColor={currentColor} />
<div className="panel gold-border rounded-3xl p-3 sm:p-4 text-center">
<p className="text-xs uppercase tracking-wide text-white/50 font-bold mb-2">Current Turn</p>
<p className="font-display font-extrabold text-xl sm:text-2xl text-outline" style={{ color: "var(--gold-light)" }}>
{currentPlayer?.username || "—"}
</p>
<span
style={{ background: COLOR_HEX[currentColor], color: textOn(currentColor) }}
className="font-display font-bold text-xs px-3 py-1 rounded-full inline-block mt-1.5"
>
{COLOR_NAME[currentColor]}
</span>
<p className="text-white/50 text-xs mt-2">{controlsCurrent ? "It's your move!" : `Waiting for ${currentPlayer?.username || "them"}…`}</p>
</div>
</div>

<div className="order-1 lg:order-2 space-y-3 sm:space-y-4">
<Board
game={game}
movableColor={movableColor}
movableIndices={game.turn.movable}
onTokenClick={(idx) => controlsCurrent && moveToken(idx)}
lastCapture={game.lastCapture}
/>
<div className="flex items-center justify-center gap-6">
<Dice3D
value={diceEvent?.value ?? game.turn.rolled ?? 1}
rolling={rolling}
spinTick={diceEvent?.t}
disabled={!canRoll || rolling}
onRoll={handleRoll}
accent={COLOR_HEX[currentColor]}
label={canRoll ? "Tap to roll" : rolling ? "Rolling…" : "Waiting…"}
size={80}
/>
<button
onClick={() => setAutoPlay((v) => !v)}
title="Auto-roll on your turn — you still pick when a real choice exists"
className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-4 py-3 font-display font-bold text-xs uppercase tracking-wide transition ${
autoPlay ? "bg-amber-400 text-ink border-amber-300" : "border-white/20 text-white/60 hover:bg-white/10"
}`}
>
<span className="text-lg leading-none">{autoPlay ? "⚡" : "🖐️"}</span>
Auto {autoPlay ? "On" : "Off"}
</button>
</div>
<ReactionBar sendReaction={sendReaction} />
</div>

<div className="order-3 space-y-3 sm:space-y-4">
<Chat chatLog={chatLog} sendChat={sendChat} setTyping={setTyping} typingUsers={typingUsers} username={session.username} />
</div>
</div>

<ReactionFeed feed={reactionFeed} />

{game.status === "finished" && (
<VictoryScreen
game={game} session={session}
onPlayAgain={() => playAgain()}
onBackToConfig={() => router.push("/room")}
/>
)}
</main>
);
}
