"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

export function useSocket() {
  const socketRef = useRef(null);
  const [game, setGame] = useState(null);
  const [session, setSession] = useState(null);
  const [connected, setConnected] = useState(false);
  const [diceEvent, setDiceEvent] = useState(null);
  const [chatLog, setChatLog] = useState([]);
  const [reactionFeed, setReactionFeed] = useState([]);
  const [startErrors, setStartErrors] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("session", (s) => setSession(s));
    socket.on("state", (g) => { setGame(g); setChatLog(g.chat || []); });
    socket.on("dice:rolled", (evt) => setDiceEvent({ ...evt, t: Date.now() }));
    socket.on("chat:message", (m) => setChatLog((prev) => [...prev, m]));
    socket.on("reaction:show", (r) => {
      setReactionFeed((prev) => [...prev, r]);
      setTimeout(() => setReactionFeed((prev) => prev.filter((x) => x.id !== r.id)), 2200);
    });
    socket.on("host:startError", (errs) => setStartErrors(errs));
    socket.on("chat:typing", ({ username, isTyping }) => {
      setTypingUsers((prev) => ({ ...prev, [username]: isTyping }));
    });

    return () => socket.disconnect();
  }, []);

  const emit = useCallback((event, payload) => socketRef.current?.emit(event, payload), []);

  return {
    connected, session, game, diceEvent, chatLog, reactionFeed, startErrors, typingUsers,
    updateSettings: (s) => emit("host:updateSettings", s),
    assignPlayer: (payload) => emit("host:assignPlayer", payload),
    addLocalGuest: (name) => emit("host:addLocalGuest", { name }),
    startMatch: () => { setStartErrors([]); emit("host:start"); },
    playAgain: () => emit("host:playAgain"),
    rollDice: () => emit("game:rollDice"),
    moveToken: (tokenIdx) => emit("game:moveToken", { tokenIdx }),
    sendChat: (text) => emit("chat:send", text),
    setTyping: (isTyping) => emit("chat:typing", isTyping),
    sendReaction: (emoji) => emit("reaction:send", emoji),
  };
}
