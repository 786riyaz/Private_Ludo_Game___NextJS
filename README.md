# Private Multiplayer Ludo

A real-time, cross-device Ludo game for one private group of friends —
Next.js (App Router) + Socket.IO, everything held in server memory, no
database. Built against the attached SRS.

## What's new in this pass

- **Dice no longer "flashes"** — tapping it always shuffles for at least
  1 full second before settling, even if the server answers in a few
  milliseconds (`MIN_SHUFFLE_MS` in `app/game/page.js`).
- **Turn indicator shows the player's name** ("Riyaz's turn"), with the
  color as a smaller badge underneath rather than the headline.
- **Synthesized sound effects** — dice shuffle/settle, token move, capture
  (a sharper hit + noise burst), landing on a safe cell (a two-note chime),
  and victory — all generated with the Web Audio API in `lib/sound.js`, so
  there are no audio files to source or host. Respects the Sound toggle in
  match settings, and sounds are triggered by diffing server state so every
  player hears the right sound, not just whoever clicked.
- **Captured tokens now retrace the path home** instead of drifting straight
  across the board. The server reports the exact ring cell a captured token
  was bumped from (`captured[].from`); the client (`buildCaptureWaypoints`
  in `lib/boardGeometry.js`) samples up to 14 waypoints back along the ring
  to base and steps a "ghost" token through them while the real token
  (already reset to base in state) stays hidden until the ghost arrives —
  same technique works for both the square and radial boards.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

`npm run dev` and `npm start` both run `server.cjs`, a custom Node server
that serves the Next.js app **and** the Socket.IO endpoint from one process
— Socket.IO needs a persistent server, which plain `next dev` doesn't give
you with the App Router.

For production:

```bash
npm run build
npm start
```

## Logging in

Edit `config/users.js` with your friend group's usernames/passwords before
you deploy. Whichever username matches `HOST_USERNAME` in that file (default
`host` / `admin123`) is the one who sees the Host Control Panel; everyone
else sees a read-only waiting room until the host starts the match.

## How it's organized

```
server.cjs          custom Next.js + Socket.IO server (single process)
config/users.js      hardcoded username/password list (SRS §3)
lib/gameEngine.js    pure, isomorphic rules engine — dynamic board geometry
                     for 2-8 players, turn/dice/capture/win logic
lib/boardGeometry.js resolves a token's abstract position to pixel coords
lib/store.js          the ENTIRE app state — one in-memory Room singleton
socket/index.js       every realtime event, server-authoritative
app/login, /room, /game    the three screens
components/            Board, Dice3D, HostPanel, Chat, etc.
scripts/                socket-level integration tests (see below)
```

### The board is genuinely dynamic, not four hardcoded images

`lib/gameEngine.js` generalizes classic Ludo math so it works for any
player count:

- Every color's ring is **13 cells**, so total ring length = `13 × arms`.
  Safe cells sit at `+0` and `+8` within each arm — same convention as
  classic Ludo, just scaled.
- **2–4 players** render on the classic cross/square board (matches your
  reference screenshots) — colors: red (TL), green (TR), yellow (BR), blue
  (BL). 2p uses red/yellow (diagonal), 3p uses red/green/yellow.
- **5–8 players** render on a **procedurally generated radial board**:
  arms placed evenly around a hub via polar coordinates (`radialGeometry()`
  in `lib/gameEngine.js`), computed fresh from `n` every time — nothing
  per-count is hand-drawn. This is a deliberate modern reinterpretation of
  your 6-player reference image, generalized to work for 5, 6, 7, *and* 8
  without needing bespoke art for each count.

### Server-authoritative, by design

The client never decides outcomes. It sends `game:rollDice` /
`game:moveToken`; the server rolls, validates legal moves
(`computeMovable`), applies captures/blockades/exact-finish/3-consecutive-
six rules, advances turns, and broadcasts the full state. Two race
conditions were caught and fixed during testing (see `turn.seq` in
`gameEngine.js`/`socket/index.js`) that could otherwise let a duplicate
`moveToken` call double-apply a roll and desync a token past the finish
line — the fix defensively clamps `applyMove` *and* invalidates stale
timers, so it's safe even against a misbehaving/malicious client.

## What's implemented vs. what's a known gap

**Implemented:** simple hardcoded login, single in-memory room, host control
panel (player count 2–8, classic/quick start, team modes, turn timer value,
rule toggles, board + turn-order preview, start validation), per-player
multi-color assignment, local "same device" guest seats controlled by the
host, dynamic board generation for 2–8 players, server-authoritative dice
+ move + capture + blockade + safe-zone + 3-six + exact-finish logic,
individual and team win conditions, chat with typing indicator, quick
reactions, victory screen, hard reset between matches. The current-turn
panel names the player, not just their color. Dice always visibly shuffles
for at least 1 second (even on a fast connection) before landing on the
server's result. Captured tokens animate retreating backward along the
ring path to their base instead of teleporting/lerping in a straight line.
Synthesized (Web Audio API, no asset files needed) sound effects for
rolling, moving, capturing, and landing on a safe cell.

**Not implemented / simplified — flagged rather than silently skipped:**
- Turn timer is stored in settings but not yet enforced server-side (no
  auto-skip on timeout).
- No reconnect grace window — a dropped socket just shows `offline`; the
  player can rejoin any time before the room is reset, but there's no
  "reconnecting…" countdown or move-forfeit-on-timeout for them specifically.
- No token skin/theme picker (Section 24 mentions it implicitly via your
  screenshots' "Select Theme" bar) — token colors are themed, but there's
  only one visual skin per color right now.
- Sound effects are synthesized tones, not sampled/recorded audio — good
  enough for feedback, but not a polished sound-design pass.

## Testing

Two flavors:

**Deterministic engine unit tests** (no server, instant, no dice luck):
```bash
node scripts/engine-unit-tests.mjs
```

**Full-stack integration tests** — hit a real running server over real
websockets:
```bash
npm run build && npm start &   # or: node server.cjs &
node scripts/smoke-test.mjs        # 4p classic: login → assign → start → play → reset
node scripts/radial-test.mjs       # confirms the 8-player board is truly generated (ringLen=104, etc.)
node scripts/full-game-test.mjs    # plays a full 2p quick-mode game to an actual winner
```

All tests currently pass. `full-game-test.mjs` is the most important
integration test — it plays a complete game start-to-finish and would have
caught the double-move race bug mentioned above; `engine-unit-tests.mjs`
is what caught it in the first place once written.
