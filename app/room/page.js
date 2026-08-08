"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "../../hooks/useSocket.js";
import HostPanel from "../../components/HostPanel.jsx";
import WaitingRoomView from "../../components/WaitingRoomView.jsx";
import TopBar from "../../components/TopBar.jsx";

export default function RoomPage() {
  const router = useRouter();
  const { connected, session, game, startErrors, updateSettings, assignPlayer, addLocalGuest, startMatch } = useSocket();

  useEffect(() => {
    if (game && (game.status === "playing" || game.status === "finished")) {
      router.push("/game");
    }
  }, [game, router]);

  if (!game || !session) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl animate-floaty mb-3">🎲</div>
          <p className="text-white/60 font-semibold">{connected ? "Joining the table…" : "Connecting…"}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-6 max-w-6xl mx-auto">
      <TopBar session={session} connected={connected} />
      {session.isHost ? (
        <HostPanel
          game={game} session={session} startErrors={startErrors}
          actions={{ updateSettings, assignPlayer, addLocalGuest, startMatch }}
        />
      ) : (
        <WaitingRoomView game={game} />
      )}
    </main>
  );
}
