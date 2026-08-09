// The ENTIRE application state lives here, in server memory. There is only
// ever one room/session. Nothing is written to disk or any database.
import { createGame, DEFAULT_SETTINGS } from "./gameEngine.js";

class Room {
constructor() {
this.reset();
}

reset() {
this.game = createGame(DEFAULT_SETTINGS);
this.sessions = new Map(); // socketId -> { username }
}

// Fully destroys the game object, chat, reactions, player assignments —
// per SRS §2 "After the game finishes". Keeps sockets connected so the
// waiting room can reform instantly.
hardReset() {
const keepPlayers = this.game.players.map((p) => ({
...p,
colors: [],
team: null,
}));
this.game = createGame(DEFAULT_SETTINGS);
this.game.players = keepPlayers;
}

// Host-triggered, any time (even mid-match). Wipes everything — players,
// colors, teams, chat, settings — and re-seeds only currently-connected
// users as blank unassigned players, ready to configure a brand new game.
endGame() {
const connectedByUser = new Map();
for (const [socketId, s] of this.sessions) connectedByUser.set(s.username, socketId);
this.game = createGame(DEFAULT_SETTINGS);
let seat = 1;
for (const [uname, socketId] of connectedByUser) {
this.game.players.push({
id: uname, username: uname, seat: seat++,
colors: [], team: null, isLocal: false, connected: true, socketId,
});
}
}
}

// A module-level singleton survives across route-handler invocations within
// the same Node process (this app intentionally runs a single custom
// server.js process — see project README for why this matters).
const globalForRoom = globalThis;
export const room = globalForRoom.__LUDO_ROOM__ || (globalForRoom.__LUDO_ROOM__ = new Room());
