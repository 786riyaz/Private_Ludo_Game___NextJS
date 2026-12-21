<div align="center">

# Private Ludo

**A real-time, cross-device Ludo game for 2 to 8 players, with team play, live chat and a board generated to fit the table**

![Next.js](https://img.shields.io/badge/Next.js-14.2-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518.18-339933?logo=nodedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.7-010101?logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)

[Live Application](https://private-ludo-game.onrender.com) · [Screenshots](#screenshots) · [Features](#key-features) · [Game Rules](#game-rules) · [Architecture](#system-architecture) · [Events](#api-documentation) · [Setup](#installation--setup)

</div>

---

<p align="center">
  <img src="00_UT/08_Game_Started.png" width="90%" alt="Private Ludo match in progress" />
</p>

## Table of Contents

- [Introduction](#introduction)
- [Project Overview](#project-overview)
- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Game Rules](#game-rules)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Architectural Decisions](#architectural-decisions)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [Data Model](#data-model)
- [API Documentation](#api-documentation)
- [Authentication & Authorization](#authentication--authorization)
- [Security](#security)
- [Important Technical Implementations](#important-technical-implementations)
- [Project Directory Structure](#project-directory-structure)
- [Environment Variables](#environment-variables)
- [Installation & Setup](#installation--setup)
- [Error Handling & Validation](#error-handling--validation)
- [Performance Considerations](#performance-considerations)
- [Deployment](#deployment)
- [Testing & Code Quality](#testing--code-quality)
- [Developer Information](#developer-information)

## Introduction

Private Ludo brings a group of friends to one table from their own phones and computers. A host configures the match, assigns colours and starts the game. Everyone else joins, rolls and moves in real time.

The server is the referee. It rolls the dice, validates every move and applies every rule, so all players see the same game.

## Project Overview

The application is a single Node.js process that serves the Next.js frontend and a Socket.IO endpoint together. It hosts **one private room**, held entirely in memory, with no database and no external services.

| Role | Capabilities |
|---|---|
| **Host** | Configures rules and teams, assigns colours, adds same-device seats, starts, replays and ends matches |
| **Player** | Joins the room, rolls and moves their own colours, chats and reacts |
| **Local seat** | A player without a separate login, whose turns are played on the host's device |

### Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> Configuring
    Configuring --> Playing: Host starts
    Playing --> Finished: Winner decided
    Finished --> Configuring: Play Again
    Playing --> Configuring: End Game
    Finished --> Configuring: End Game
```

## Screenshots

### Sign-in and Room Setup

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/01_Login_Screen.png" width="100%" alt="Sign-in screen" /><br /><sub>Sign-in screen</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/02_Room_Page.png" width="100%" alt="Room page" /><br /><sub>Room page</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/03_Creating_Local_Player.png" width="100%" alt="Creating a local player" /><br /><sub>Creating a local player</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/04_Local_Player_Created.png" width="100%" alt="Local player added" /><br /><sub>Local player added</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/05_Online_Player_Joined.png" width="100%" alt="Online player joined" /><br /><sub>Online player joined</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/06_Online_Player_Visible_on_Room_Creation.png" width="100%" alt="Online player listed in the room" /><br /><sub>Online player listed in the room</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/07_Assigned_Color.png" width="100%" alt="Colour assignment" /><br /><sub>Colour assignment</sub></td>
</tr>
</table>

### Gameplay

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/15_Players_Turn.png" width="100%" alt="A player’s turn" /><br /><sub>A player’s turn</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/16_Six_to_Open.png" width="100%" alt="Rolling a six to bring a token out" /><br /><sub>Rolling a six to bring a token out</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/17_Auto_Movement.png" width="100%" alt="Automatic movement" /><br /><sub>Automatic movement</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/18_Token_Selection_for_6.png" width="100%" alt="Choosing a token after a six" /><br /><sub>Choosing a token after a six</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/19_Token_Selection_Normally.png" width="100%" alt="Choosing a token on a regular roll" /><br /><sub>Choosing a token on a regular roll</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/20_End_Game_Prompt.png" width="100%" alt="End Game confirmation" /><br /><sub>End Game confirmation</sub></td>
</tr>
</table>

### Chat and Reactions

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/09_Chat_Option.png" width="100%" alt="Chat panel" /><br /><sub>Chat panel</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/10_Host_Sending_Message_in_Chat_Room.png" width="100%" alt="Host sending a message" /><br /><sub>Host sending a message</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/11_Host_Message_Visible_To_All.png" width="100%" alt="Host message visible to all" /><br /><sub>Host message visible to all</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/12_Players_Sending_Message.png" width="100%" alt="Players sending messages" /><br /><sub>Players sending messages</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="00_UT/13_Player_Message_Visible_to_All.png" width="100%" alt="Player message visible to all" /><br /><sub>Player message visible to all</sub></td>
<td width="50%" align="center" valign="top"><img src="00_UT/14_Players_Reactions.png" width="100%" alt="Player reactions" /><br /><sub>Player reactions</sub></td>
</tr>
</table>

## Key Features

**Gameplay**
- 2 to 8 players, on a classic cross board (2 to 4) or a generated radial board (5 to 8).
- Classic and Quick Start modes.
- Individual play, 2, 3 or 4 teams, or custom team assignment.
- One player may control several colours.
- Configurable rules: safe zones, extra turn on six, three-sixes forfeit, blockades, friendly capture and auto-move.

**Experience**
- 3D dice with a visible shuffle on every roll.
- Cell-by-cell token movement, and captured tokens that retrace the path home.
- Synthesised sound effects for rolling, moving, capturing, safe cells and victory.
- Auto-roll toggle, which rolls on your turn while leaving move choices to you.
- Responsive layout for phones and desktops.

**Social**
- Table chat with typing indicator and unread counter.
- Quick emoji reactions.
- Victory screen with winner, team and match duration.

## Game Rules

### Board and colours

| Players | Board | Colours |
|---|---|---|
| 2 | Classic cross | Red, Yellow |
| 3 | Classic cross | Red, Green, Yellow |
| 4 | Classic cross | Red, Green, Yellow, Blue |
| 5 to 8 | Radial | Red, Green, Orange, Blue, Yellow, Purple, Teal, Pink (first *n*) |

Each colour has four tokens, a 13-cell segment of the shared track and a six-cell home column. The ring is 52 cells on the classic board and `13 × n` on a radial board.

### Turns and movement

- A six is needed to bring a token out. In Quick Start, each colour begins with one token already on the track.
- A roll that would carry a token past the finish cannot be played with that token.
- A roll with no legal move passes the turn.
- With **Extra Turn on Six** enabled, a six or a capture earns another roll.
- A token reaching home always earns another roll.
- With **Three Consecutive Six Rule** enabled, the third six in a row forfeits the turn.
- With **Auto Move** enabled, the server plays the move when every option has the same outcome.

### Safety and capture

- With **Safe Zones** enabled, the first and ninth cell of every segment protect tokens from capture.
- A rival stack is sent home when the arriving side's token count on that cell equals or exceeds it. A lone token cannot capture a pair.
- The token that has just moved is never captured by its own move.
- With **Blockades** enabled, a token cannot land on a cell holding two or more rival tokens of one colour.

### Teams and winning

- Teammates never blockade each other, and capture each other only when **Friendly Capture** is enabled.
- A team wins when all of its colours have finished.
- When a colour in a team finishes, its turn passes to a teammate who is still playing.
- In individual play, the first colour home is shown as the winner, and the match ends when only one colour remains unfinished.

### Turn timer

The host can select Off, 15, 30 or 60 seconds. The choice is stored with the match settings; turns are not skipped automatically.

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| UI | Next.js 14.2 (App Router), React 18.3 | Pages and components |
| Styling | Tailwind CSS 3.4, PostCSS, Autoprefixer | Theme and responsive layout |
| Rendering | SVG, CSS 3D transforms, `requestAnimationFrame` | Board, dice and animation |
| Audio | Web Audio API | Synthesised effects, no audio files |
| Real-time | Socket.IO 4.7 (server and client) | Game state, chat, reactions |
| Server | Node.js ≥ 18.18, custom HTTP server | Next.js and Socket.IO in one process |
| State | In-memory `Room` singleton | The single game room |

## System Architecture

```mermaid
flowchart LR
    subgraph Clients
        H["Host browser"]
        P["Player browsers"]
    end
    subgraph Server["Single Node.js process"]
        NX["Next.js pages and API routes"]
        IO["Socket.IO handlers"]
        EN["Game engine"]
        RM[("In-memory Room")]
    end
    H & P -->|"HTTP"| NX
    H & P <-->|"WebSocket"| IO
    IO --> EN
    IO <--> RM
```

### A turn, end to end

```mermaid
sequenceDiagram
    participant C as Current player
    participant S as Server
    participant E as Game engine
    participant A as All players
    C->>S: game:rollDice
    S->>S: Check turn ownership
    S->>E: Roll and compute legal moves
    S-->>A: dice:rolled and state
    C->>S: game:moveToken
    S->>E: Apply move and captures
    E-->>S: New token positions
    S-->>A: state
```

## Architectural Decisions

| Decision | Rationale |
|---|---|
| Custom server (`server.cjs`) | Socket.IO needs a persistent HTTP server alongside Next.js |
| Server-authoritative play | Clients send intentions only; outcomes come from the server |
| Full-state broadcast | The state is small and has nothing private, so clients never drift |
| Isomorphic engine | `lib/gameEngine.js` drives server rules and client geometry |
| Computed radial board | One polar-coordinate routine covers 5 to 8 arms without per-count artwork |
| In-memory storage | A private game session needs no persistence or database setup |

## Frontend Architecture

| Route | Purpose |
|---|---|
| `/` | Redirects to `/room` or `/login` |
| `/login` | Sign-in |
| `/room` | Host control panel, or waiting room for players |
| `/game` | Board, dice, players, chat and victory screen |

`middleware.js` redirects visitors without a session away from `/room` and `/game`.

| Component | Responsibility |
|---|---|
| `Board` | SVG boards, tokens, movement and capture animation |
| `Dice3D` | Six-faced CSS cube that spins until the server result arrives |
| `HostPanel` | Match configuration, player assignment, previews, start |
| `WaitingRoomView` | Read-only lobby |
| `PlayerHUD`, `TopBar` | Players, connection status, logout, End Game |
| `Chat`, `ReactionBar`, `ReactionFeed` | Messages and reactions |
| `VictoryScreen` | Result and replay |
| `LoginForm` | Credentials with show/hide password |

The `useSocket` hook is the client's single gateway: it subscribes to server events and exposes game actions.

## Backend Architecture

| Module | Responsibility |
|---|---|
| `server.cjs` | Creates the HTTP server, attaches Next.js and Socket.IO |
| `socket/index.js` | Authentication, permissions, host actions, turns, chat |
| `lib/gameEngine.js` | Layouts, legal moves, captures, wins, turn rotation |
| `lib/boardGeometry.js` | Token coordinates and animation waypoints |
| `lib/store.js` | The `Room`: game state and connected sessions |
| `lib/auth.js` | Session cookie parsing |
| `config/users.js` | Accounts and host selection |

## Data Model

There is no database. One `game` object describes the whole match.

```mermaid
erDiagram
    GAME ||--|| SETTINGS : has
    GAME ||--|| LAYOUT : uses
    GAME ||--|| TURN : tracks
    GAME ||--o{ PLAYER : seats
    GAME ||--o{ TOKENSET : holds
    GAME ||--o{ CHATMESSAGE : stores
```

| Object | Fields |
|---|---|
| `game` | `status`, `settings`, `layout`, `players`, `tokens`, `turn`, `chat`, `reactions`, `winners`, `winningTeam`, `lastCapture`, `createdAt` |
| `player` | `id`, `username`, `seat`, `colors`, `team`, `isLocal`, `connected`, `socketId` |
| `layout` | `mode`, `n`, `colors`, `ringLen`, `startOffset` |
| `turn` | `order`, `colorIndex`, `consecutiveSixes`, `rolled`, `movable`, `awaitingMove`, `seq` |
| `tokens` | Four positions for each colour |

### Token positions

| Value | Meaning |
|---|---|
| `-1` | In base |
| `0` to `ringLen − 2` | On the shared track, relative to the colour's start |
| `ringLen − 1` to `ringLen + 4` | In the home column |
| `ringLen + 5` | Finished |

<details>
<summary><strong>Default settings</strong></summary>

| Setting | Default |
|---|---|
| `playerCount` | 4 |
| `mode` | `classic` |
| `teamMode` | `individual` |
| `turnTimerSec` | 0 (off) |
| `safeZones` | true |
| `extraTurnOnSix` | true |
| `threeSixRule` | false |
| `exactFinish` | true |
| `blockades` | false |
| `friendlyCapture` | false |
| `autoMove` | true |
| `sound` | true |
| `animationSpeed` | `normal` |
</details>

## API Documentation

### HTTP

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/login` | Body `{ username, password }`. Sets the session cookie, or returns 401 |
| POST | `/api/logout` | Clears the session cookie |
| GET | `/api/state` | Returns `authed`, `username` and `isHost` |

### Socket.IO: client to server

| Event | Payload | Permission |
|---|---|---|
| `host:updateSettings` | Partial settings | Host, outside a running match |
| `host:assignPlayer` | `targetUsername`, `addColor`, `removeColor`, `team`, `isLocal`, `seat` | Host, outside a running match |
| `host:addLocalGuest` | `{ name }` | Host, outside a running match |
| `host:start` | None | Host |
| `host:playAgain` | None | Host |
| `host:endGame` | None | Host |
| `game:rollDice` | None | Owner of the current colour |
| `game:moveToken` | `{ tokenIdx }` | Owner of the current colour |
| `chat:send` | Text | Signed in |
| `chat:typing` | Boolean | Signed in |
| `reaction:send` | Emoji from the allowed set | Signed in |

### Socket.IO: server to client

| Event | Purpose |
|---|---|
| `session` | Username and host flag |
| `state` | Complete game object |
| `dice:rolled` | Colour and value |
| `chat:message`, `chat:typing` | Chat activity |
| `reaction:show` | Reaction display |
| `host:startError` | Reasons the match cannot start |
| `auth:error` | Connection without a session |

**Play Again** keeps the players and resets colours, teams, settings and chat. **End Game** also rebuilds the player list from those currently connected.

## Authentication & Authorization

- Accounts are a fixed list in `config/users.js`, maintained by the host. There is no registration.
- Sign-in sets the `ludo_user` cookie (`HttpOnly`, `SameSite=Lax`, 12 hours).
- The socket handshake reads the same cookie.
- The user named in `HOST_USERNAME` receives host permissions.
- A player may act only for colours assigned to them. The host may also act for local seats.

## Security

**Built-in protections**
- Turn ownership, roll state and move legality are checked on the server.
- A turn sequence number cancels stale timers, and duplicate moves cannot resolve one roll twice.
- Host events are verified on the server.
- Chat messages are limited to 500 characters and 200 entries, and reactions to a fixed emoji set.
- React escapes chat text when rendering.

**Intended use.** The sign-in is designed for a trusted, private group. Credentials are stored in plain text, the session cookie is unsigned, the Socket.IO server accepts any origin, and there is no rate limiting. Do not use this authentication model to protect a public service or sensitive data.

## Important Technical Implementations

**Generated radial board.** `radialGeometry(n)` spaces the arms evenly around a central hub, places 13 cells along each arm's corner-shaped path and sizes cells from the tightest gap between neighbours.

**Authoritative dice.** The client spins the die immediately and settles on the server's value after at least one second.

**Path animation.** A movement is traced through every intermediate cell with an eased `requestAnimationFrame` tween. A captured token appears as a "ghost" running backward to base, with capture origin supplied by the server.

**State-driven sound.** Effects are chosen by comparing consecutive server states, so remote players hear the same events.

**Token stacking.** Tokens sharing a cell are offset into a small cluster so each remains visible.

**Reconnection.** A returning user is matched by username and keeps their seat and colours.

## Project Directory Structure

```text
.
├── 00_UT/                # Application screenshots
├── app/
│   ├── api/              # login, logout, state
│   ├── game/  login/  room/
│   └── layout.js  page.js  globals.css
├── components/           # Board, Dice3D, HostPanel, Chat and other UI
├── config/users.js       # Accounts and host
├── hooks/useSocket.js
├── lib/                  # gameEngine, boardGeometry, store, auth, sound, colors
├── scripts/              # Engine and integration tests
├── socket/index.js       # Real-time event handlers
├── middleware.js
├── server.cjs
├── next.config.mjs
├── tailwind.config.cjs
└── package.json
```

## Environment Variables

No `.env` file or external credentials are required.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port, set in the shell or hosting platform |
| `NODE_ENV` | development | `npm start` sets `production` |
| `LUDO_BASE_URL` | `http://localhost:3311` | Target for the smoke test |

## Installation & Setup

**Prerequisites:** Node.js 18.18 or later and npm.

1. Install dependencies.

   ```bash
   npm install
   ```

2. Edit `config/users.js`: set your own usernames and strong passwords, and set `HOST_USERNAME` to one of them.

3. Start the development server.

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` and sign in.

To play on other devices on the same network, open `http://<host-computer-ip>:3000`.

### Playing a match

1. Players sign in and appear in the room.
2. The host chooses the player count, mode, teams and rules.
3. The host assigns every colour, adding local seats if needed.
4. The host presses **Start Match**.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Production server |
| `npm run lint` | Next.js lint |

## Error Handling & Validation

Before a match starts, the server requires that:

- every colour is assigned, and to one player only;
- at least two players hold colours;
- in team modes, every active player has a team.

Failures are listed in the host panel. Invalid or out-of-turn game events are ignored. The login form reports wrong credentials and an unreachable server, and the top bar shows online or offline status.

## Performance Considerations

- State lives in memory, with no database round trips.
- The dice responds instantly, independent of network latency.
- Animations run on `requestAnimationFrame`, and interrupted tweens are cleaned up.
- Chat history is capped at 200 messages.
- Sound effects need no asset downloads.

## Deployment

**Live application:** [private-ludo-game.onrender.com](https://private-ludo-game.onrender.com), hosted on Render.

Deploy as a **single, continuously running Node.js instance** on a host that supports WebSockets.

| Step | Command |
|---|---|
| Build | `npm install && npm run build` |
| Start | `npm start` |

The build needs the Tailwind tooling listed in `devDependencies`, so install those during the build. A restart or redeploy clears the current match. Serverless platforms and multiple instances do not suit the in-memory room.

## Testing & Code Quality

Rule tests run directly against the engine, without a server:

```bash
node scripts/engine-unit-tests.mjs   # capture, safe cells, finish bounds, waypoints
node scripts/team-rules-test.mjs     # stack capture, team turns, equivalent moves
```

Integration scripts drive a running server over real WebSockets:

| Script | Scenario |
|---|---|
| `smoke-test.mjs` | Login, four-player setup, play and reset |
| `radial-test.mjs` | Eight-player board generation |
| `full-game-test.mjs` | A two-player Quick Start game to a winner |

These scripts connect to port 3311 and sign in with dedicated test accounts named in each script. Add those accounts to a local copy of `config/users.js`, make `host` the host, and start the server with `PORT=3311`.

Game rules are kept in pure functions, separate from networking and UI, and React runs in Strict Mode.

## Developer Information

Designed and developed by **Riyaz Pathan**.
