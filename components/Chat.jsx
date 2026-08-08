"use client";
import { useEffect, useRef, useState } from "react";

const QUICK_EMOJI = ["👍", "😂", "🔥", "😮", "🎉", "❤️", "👏"];

export default function Chat({ chatLog, sendChat, setTyping, typingUsers, username }) {
  const [text, setText] = useState("");
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const bottomRef = useRef(null);
  const lastLen = useRef(0);

  useEffect(() => {
    if (chatLog.length > lastLen.current && !open) setUnread((u) => u + (chatLog.length - lastLen.current));
    lastLen.current = chatLog.length;
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatLog, open]);

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    sendChat(text.trim());
    setText("");
    setTyping(false);
  }

  const someoneTyping = Object.entries(typingUsers || {}).some(([u, v]) => v && u !== username);

  return (
    <div className="panel gold-border rounded-3xl overflow-hidden flex flex-col" style={{ height: open ? 380 : 56 }}>
      <button
        onClick={() => { setOpen((o) => !o); if (!open) setUnread(0); }}
        className="flex items-center justify-between px-4 py-3 shrink-0"
      >
        <span className="font-display font-extrabold" style={{ color: "var(--gold-light)" }}>💬 Chat</span>
        <div className="flex items-center gap-2">
          {unread > 0 && !open && <span className="bg-amber-400 text-ink text-[11px] font-bold rounded-full px-2 py-0.5">{unread}</span>}
          <span className="text-white/50 text-xs">{open ? "hide" : "show"}</span>
        </div>
      </button>
      {open && (
        <>
          <div className="flex-1 overflow-y-auto scrollbar-thin px-4 space-y-2 pb-2">
            {chatLog.map((m) => (
              <div key={m.id} className="text-sm">
                <span className="font-bold" style={{ color: "var(--gold-light)" }}>{m.username}:</span>{" "}
                <span className="text-white/85">{m.text}</span>
              </div>
            ))}
            {chatLog.length === 0 && <p className="text-white/30 text-xs italic">No messages yet — say hi!</p>}
            <div ref={bottomRef} />
          </div>
          {someoneTyping && <p className="px-4 text-[11px] text-white/40 italic pulse-soft">someone is typing…</p>}
          <form onSubmit={submit} className="flex gap-2 p-3 border-t border-white/10">
            <input
              value={text}
              onChange={(e) => { setText(e.target.value); setTyping(true); }}
              onBlur={() => setTyping(false)}
              placeholder="Type a message…"
              className="flex-1 rounded-lg bg-white/95 text-ink text-sm px-3 py-2 font-medium outline-none"
            />
            <button className="btn-gold rounded-lg px-3 py-2 text-sm font-bold">Send</button>
          </form>
        </>
      )}
    </div>
  );
}

export function ReactionBar({ sendReaction }) {
  return (
    <div className="flex gap-1.5 justify-center flex-wrap">
      {QUICK_EMOJI.map((e) => (
        <button key={e} onClick={() => sendReaction(e)} className="text-xl bg-white/5 hover:bg-white/15 rounded-full w-10 h-10 flex items-center justify-center transition active:scale-90">
          {e}
        </button>
      ))}
    </div>
  );
}

export function ReactionFeed({ feed }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 flex flex-col items-end gap-1 z-50">
      {feed.map((r) => (
        <div key={r.id} className="animate-popin bg-black/50 backdrop-blur rounded-full px-3 py-1 text-sm font-semibold flex items-center gap-1.5">
          <span className="text-lg">{r.emoji}</span>
          <span className="text-white/70 text-xs">{r.username}</span>
        </div>
      ))}
    </div>
  );
}
