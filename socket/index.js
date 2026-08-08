// socket/index.js
import { room } from "../lib/store.js";
import { usernameFromCookieHeader } from "../lib/auth.js";
import { isHost } from "../config/users.js";
import {
  buildLayout, currentColor, computeMovable, applyMove,
  rollDiceValue, nextColorIndex, colorHasWon, emptyTokens,
} from "../lib/gameEngine.js";

function publicState() {
  // Never trust the client with anything private; there isn't anything
  // private in a Ludo game, so we just broadcast the whole game object.
  return room.game;
}

function broadcast(io) {
  io.emit("state", publicState());
}

function findPlayer(username) {
  return room.game.players.find((p) => p.username === username);
}

// A socket may act for `color` if it directly owns it, or — for same-device
// "local" seats added by the host — if the acting user IS the host, since
// local guests share the host's browser/device and have no login of their own.
function canActFor(username, color) {
  const game = room.game;
  const owner = game.players.find((p) => p.colors.includes(color));
  if (!owner) return false;
  if (owner.username === username) return true;
  if (owner.isLocal && isHost(username)) return true;
  return false;
}

function validateStart(game) {
  const errors = [];
  const assignedColors = new Set();
  game.players.forEach((p) => p.colors.forEach((c) => assignedColors.add(c)));
  const missing = game.layout.colors.filter((c) => !assignedColors.has(c));
  if (missing.length) errors.push(`Unassigned color(s): ${missing.join(", ")}`);
  const seen = new Set();
  game.players.forEach((p) => p.colors.forEach((c) => {
    if (seen.has(c)) errors.push(`Color "${c}" is assigned to more than one player.`);
    seen.add(c);
  }));
  const activePlayers = game.players.filter((p) => p.colors.length > 0);
  if (activePlayers.length < 2) errors.push("Need at least 2 connected players with colors assigned.");
  if (game.settings.teamMode !== "individual") {
    const noTeam = activePlayers.filter((p) => !p.team);
    if (noTeam.length) errors.push(`Missing team assignment for: ${noTeam.map((p) => p.username).join(", ")}`);
  }
  return errors;
}

export function registerSocketHandlers(io) {
  io.on("connection", (socket) => {
    const cookieHeader = socket.request.headers.cookie;
    const username = usernameFromCookieHeader(cookieHeader);
    if (!username) {
      socket.emit("auth:error", "Not logged in");
      socket.disconnect(true);
      return;
    }
    room.sessions.set(socket.id, { username });

    // --- join / rejoin -----------------------------------------------
    let player = findPlayer(username);
    if (!player) {
      player = {
        id: username,
        username,
        seat: room.game.players.length + 1,
        colors: [],
        team: null,
        isLocal: false,
        connected: true,
        socketId: socket.id,
      };
      room.game.players.push(player);
    } else {
      player.connected = true;
      player.socketId = socket.id;
    }
    socket.emit("session", { username, isHost: isHost(username) });
    broadcast(io);

    // --- host: match settings -----------------------------------------
    socket.on("host:updateSettings", (partialSettings) => {
      if (!isHost(username) || room.game.status === "playing") return;
      room.game.settings = { ...room.game.settings, ...partialSettings };
      const layout = buildLayout(room.game.settings.playerCount, room.game.settings.colorOrder);
      room.game.layout = { mode: layout.mode, n: layout.n, colors: layout.colors, ringLen: layout.ringLen, startOffset: layout.startOffset };
      // Drop colors that no longer exist in the new layout.
      const valid = new Set(layout.colors);
      room.game.players.forEach((p) => { p.colors = p.colors.filter((c) => valid.has(c)); });
      // Player count / mode changed while still configuring — always
      // regenerate a fresh token set so "Quick Start" and player-count
      // changes actually take effect (and no stale color keys linger).
      room.game.tokens = emptyTokens(layout.colors, room.game.settings.mode);
      broadcast(io);
    });

    // --- host: assign a color/team/mode to a player --------------------
    socket.on("host:assignPlayer", ({ targetUsername, addColor, removeColor, team, isLocal, seat }) => {
      if (!isHost(username) || room.game.status === "playing") return;
      const target = findPlayer(targetUsername);
      if (!target) return;
      if (addColor && room.game.layout.colors.includes(addColor)) {
        room.game.players.forEach((p) => { p.colors = p.colors.filter((c) => c !== addColor); });
        if (!target.colors.includes(addColor)) target.colors.push(addColor);
      }
      if (removeColor) target.colors = target.colors.filter((c) => c !== removeColor);
      if (team !== undefined) target.team = team;
      if (isLocal !== undefined) target.isLocal = isLocal;
      if (seat !== undefined) target.seat = seat;
      broadcast(io);
    });

    // --- host: add a "local" guest seat (same-device player) -----------
    socket.on("host:addLocalGuest", ({ name }) => {
      if (!isHost(username) || room.game.status === "playing") return;
      const guestId = `local-${Date.now()}`;
      room.game.players.push({
        id: guestId, username: name || `Guest ${room.game.players.length + 1}`,
        seat: room.game.players.length + 1, colors: [], team: null,
        isLocal: true, connected: true, socketId: null,
      });
      broadcast(io);
    });

    // --- host: start match ----------------------------------------------
    socket.on("host:start", () => {
      if (!isHost(username)) return;
      const errors = validateStart(room.game);
      if (errors.length) { socket.emit("host:startError", errors); return; }
      // Fresh, guaranteed-correct token seeding for the chosen mode —
      // don't rely on whatever tokens happened to be left over.
      room.game.tokens = emptyTokens(room.game.layout.colors, room.game.settings.mode);
      room.game.status = "playing";
      room.game.turn.order = room.game.layout.colors.slice();
      room.game.turn.colorIndex = 0;
      room.game.turn.consecutiveSixes = 0;
      room.game.turn.rolled = null;
      room.game.turn.movable = [];
      room.game.turn.awaitingMove = false;
      room.game.turn.seq = 0;
      room.game.winners = [];
      room.game.createdAt = Date.now();
      broadcast(io);
    });

    // --- host: play again / reset ---------------------------------------
    socket.on("host:playAgain", () => {
      if (!isHost(username)) return;
      room.hardReset();
      broadcast(io);
    });

    // --- gameplay: roll dice ---------------------------------------------
    socket.on("game:rollDice", () => {
      const game = room.game;
      if (game.status !== "playing") return;
      const color = currentColor(game);
      if (!canActFor(username, color)) return; // not your color
      if (game.turn.rolled !== null) return; // already rolled this turn
      const seq = ++game.turn.seq; // invalidates any earlier in-flight timers for this turn
      const value = rollDiceValue();
      game.turn.rolled = value;
      const movable = computeMovable(game, color, value);
      game.turn.movable = movable;

      if (value === 6) {
        game.turn.consecutiveSixes += 1;
      } else {
        game.turn.consecutiveSixes = 0;
      }

      const threeSixForfeit = game.settings.threeSixRule && game.turn.consecutiveSixes >= 3;
      if (threeSixForfeit || movable.length === 0) {
        game.turn.movable = []; // nothing is legally clickable during the forfeit pause
        io.emit("dice:rolled", { color, value });
        setTimeout(() => {
          if (game.turn.seq !== seq) return; // a newer roll/reset already superseded this one
          game.turn.consecutiveSixes = 0;
          game.turn.rolled = null;
          game.turn.movable = [];
          game.turn.colorIndex = nextColorIndex(game, game.turn.colorIndex);
          broadcast(io);
        }, 700);
        broadcast(io);
        return;
      }

      if (movable.length === 1 && game.settings.autoMove) {
        const tokenIdx = movable[0];
        // Clear `movable` immediately so a concurrent/duplicate moveToken
        // call can't also resolve this same roll (server stays authoritative
        // and single-writer even under a racy or malicious client).
        game.turn.movable = [];
        io.emit("dice:rolled", { color, value });
        setTimeout(() => {
          if (game.turn.seq !== seq) return;
          resolveMove(io, color, tokenIdx, value);
        }, 550);
        broadcast(io);
        return;
      }

      io.emit("dice:rolled", { color, value });
      broadcast(io);
    });

    // --- gameplay: move a token -------------------------------------------
    socket.on("game:moveToken", ({ tokenIdx }) => {
      const game = room.game;
      if (game.status !== "playing") return;
      const color = currentColor(game);
      if (!canActFor(username, color)) return;
      if (game.turn.rolled === null) return;
      if (!game.turn.movable.includes(tokenIdx)) return;
      game.turn.seq++; // supersede any pending timer for this roll
      resolveMove(io, color, tokenIdx, game.turn.rolled);
    });

    // --- chat --------------------------------------------------------------
    socket.on("chat:send", (text) => {
      if (!text || !text.trim()) return;
      const msg = { id: `${Date.now()}-${Math.random()}`, username, text: String(text).slice(0, 500), ts: Date.now() };
      room.game.chat.push(msg);
      if (room.game.chat.length > 200) room.game.chat.shift();
      io.emit("chat:message", msg);
    });

    socket.on("chat:typing", (isTyping) => {
      socket.broadcast.emit("chat:typing", { username, isTyping: !!isTyping });
    });

    // --- reactions -----------------------------------------------------------
    socket.on("reaction:send", (emoji) => {
      const allowed = ["👍", "😂", "🔥", "😮", "🎉", "❤️", "👏"];
      if (!allowed.includes(emoji)) return;
      const r = { id: `${Date.now()}-${Math.random()}`, username, emoji, ts: Date.now() };
      io.emit("reaction:show", r);
    });

    // --- disconnect ----------------------------------------------------------
    socket.on("disconnect", () => {
      room.sessions.delete(socket.id);
      const p = findPlayer(username);
      if (p) p.connected = false;
      broadcast(io);
    });
  });

  function resolveMove(io, color, tokenIdx, roll) {
    const game = room.game;
    const { tokens, captured, justFinished } = applyMove(game, color, tokenIdx, roll);
    game.tokens = tokens;
    game.lastCapture = captured.length ? { at: Date.now(), captured, by: color } : null;

    const teamMode = game.settings.teamMode !== "individual";
    const wonColors = game.layout.colors.filter((c) => colorHasWon(game.tokens, c, game.layout.ringLen));
    wonColors.forEach((c) => { if (!game.winners.includes(c)) game.winners.push(c); });

    const allDone = game.layout.colors.every((c) => colorHasWon(game.tokens, c, game.layout.ringLen))
      || (!teamMode && game.winners.length >= game.layout.colors.length - 1);

    const extraTurn = game.settings.extraTurnOnSix && roll === 6 && !allDone;
    const captureBonus = game.settings.extraTurnOnSix && captured.length > 0 && !allDone;

    game.turn.rolled = null;
    game.turn.movable = [];

    if (allDone) {
      game.status = "finished";
      broadcast(io);
      return;
    }

    if (!(extraTurn || captureBonus || justFinished)) {
      game.turn.colorIndex = nextColorIndex(game, game.turn.colorIndex);
      game.turn.consecutiveSixes = 0;
    }
    broadcast(io);
  }
}
