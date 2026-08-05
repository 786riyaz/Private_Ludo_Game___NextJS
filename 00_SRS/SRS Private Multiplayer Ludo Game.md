# Software Requirements Specification (SRS)

# Private Multiplayer Ludo Game

Version: 1.0

---

# 1. Project Overview

## Project Name

**Private Multiplayer Ludo**

---

## Objective

Develop a modern, real-time, cross-device Ludo game exclusively for a private group of friends.

Unlike public multiplayer games, this application is intended to host only **one game session at a time**, managed by a designated host.

The application should support:

* Local (same device) multiplayer
* Online multiplayer
* Hybrid multiplayer (local + remote simultaneously)
* Configurable rules
* Team gameplay
* Dynamic board generation
* Clean UI
* Smooth animations
* No permanent data storage

The focus is on simplicity, flexibility, and a polished gameplay experience.

---

# 2. Technology Stack

## Frontend

* Next.js (Latest App Router)
* React
* TypeScript
* Tailwind CSS
* shadcn/ui
* Framer Motion
* React Context / Zustand

---

## Backend

* Next.js Route Handlers
* Socket.IO
* TypeScript

---

## Storage

**No MongoDB**

**No SQL**

**No Firebase**

**No Supabase**

The application stores the entire game state in memory.

Example

```ts
const gameState = {
  settings:{},
  players:[],
  teams:[],
  board:{},
  chat:[],
  reactions:[],
  turn:{},
  dice:{},
  status:"waiting"
}
```

After the game finishes:

* Destroy the game object
* Remove all chat
* Remove all player assignments
* Reset server memory

No game history should exist.

---

# 3. Authentication

Authentication is intentionally simple.

The host maintains a predefined list of usernames and passwords inside a configuration file.

Example

```ts
export const USERS = [
  {
    username:"riyaz",
    password:"123456"
  },
  {
    username:"rahul",
    password:"123456"
  }
]
```

Supported

* Login

Not Required

* Registration
* Logout
* Forgot Password
* Remember Me
* Email Verification
* User Profiles
* Profile Editing

---

# 4. Single Room Architecture

The application supports only **one active room**.

There are:

* No room codes
* No lobby browser
* No matchmaking
* No public rooms
* No private rooms

Only one host-controlled game session exists.

When a game ends:

Everything is reset.

---

# 5. Host Control Panel

This is the heart of the application.

Before every game, the host configures the complete match.

## Match Settings

Host can configure:

* Number of Players (2–8)
* Board Layout
* Team Mode
* Turn Timer
* Quick Start
* Classic Mode
* Safe Zones
* Extra Turn on Six
* Three Consecutive Six Rule
* Exact Finish Rule
* Blockades
* Auto Move
* Sound
* Animation Speed

---

# 6. Player Assignment

The host manually assigns:

* Logged-in user
* Player seat
* Token colors
* Team
* Local or Remote mode

Nothing is automatic.

---

# 7. Player Counts

Supported

* 2
* 3
* 4
* 5
* 6
* 7
* 8

The game engine should dynamically generate the board and movement paths based on the selected player count.

---

# 8. Multi-Color Player Support

A player may control multiple colors.

Examples

## Example 1

Player A

* Red
* Yellow

Player B

* Blue
* Green

---

## Example 2

Player A

* Red
* Green
* Blue

Player B

* Yellow

---

## Example 3

Eight-player board

Player A controls

* Red
* Purple

Player B controls

* Blue

Player C controls

* Green

etc.

The turn engine should work by **color turns**, regardless of which human controls those colors.

---

# 9. Team Mode

Support:

Individual

2 Teams

3 Teams

4 Teams

Custom Teams

Examples

Red + Yellow

vs

Blue + Green

or

Every color independent.

Winning can be:

Individual

or

Team-based.

---

# 10. Local Multiplayer

The application should fully support one-device gameplay.

Examples

4 friends around one laptop.

6 friends around one tablet.

8 players on one computer.

Features

* Shared screen
* Automatic turn switching
* Turn notification
* Optional hidden dice until active player begins
* Touch-friendly interface

---

# 11. Hybrid Multiplayer

This is a required feature.

Example

8-player game

Player A - Local

Player B - Local

Player C - Phone

Player D - Laptop

Player E - Tablet

Player F - Phone

Player G - Local

Player H - Desktop

All players participate in the same game.

The game engine should not differentiate between local and remote players except for input handling.

---

# 12. Game Modes

## Classic

Tokens leave home only after rolling six.

---

## Quick Start

Every color starts with one token already outside home.

Remaining tokens stay inside.

---

# 13. Rule Configuration

Host may enable or disable:

Quick Start

Extra Turn on Six

Three Consecutive Six Rule

Exact Finish

Safe Zones

Blockades

Auto Move

Turn Timer

Animation Speed

Sound

---

# 14. Dice Engine

Server authoritative.

Features

Random dice generation

Dice animation

Dice lock during turn

Prevent duplicate rolls

Prevent cheating

---

# 15. Token Engine

Support

Four tokens per color

Token selection

Move validation

Safe zones

Capturing

Home path

Winning

Collision handling

Multiple possible moves

Automatic move when only one option exists

---

# 16. Dynamic Board Engine

The board must not be hardcoded.

Instead, generate it dynamically.

The engine should produce layouts for:

2 Players

3 Players

4 Players

5 Players

6 Players

7 Players

8 Players

Each layout includes

Home

Spawn

Safe cells

Shared path

Home stretch

Finish

Center

---

# 17. Turn Engine

Turn order depends on assigned colors.

Example

Red

Blue

Yellow

Green

Purple

etc.

If Player A owns Red and Yellow, they will play twice during a full rotation—once for each color—because turns belong to colors, not people.

---

# 18. Real-Time Multiplayer

Use Socket.IO.

Synchronize

Dice

Moves

Turns

Chat

Reactions

Reconnects

Settings

Game state

The server is always the source of truth.

---

# 19. Chat System

Include an in-game chat.

Features

Messages

Emoji picker

Quick reactions

Typing indicator

Unread indicator

Auto-scroll

Chat exists only during the current game.

Delete it when the game ends.

---

# 20. Reaction System

Players can react using emojis.

Examples

👍

😂

🔥

😮

🎉

❤️

👏

Reactions appear temporarily and do not persist after the game.

---

# 21. Accessibility

Support

Keyboard navigation

Large touch targets

High contrast mode

Responsive UI

Screen-reader labels where practical

Clear focus indicators

---

# 22. Animations

Animate

Dice

Token movement

Captures

Winning

Turn transitions

Lobby transitions

Configuration changes

Use Framer Motion.

Animations should remain smooth even on lower-end devices.

---

# 23. Audio

Include

Dice

Movement

Capture

Victory

Turn notification

Message notification

Mute option

Volume control

---

# 24. UI Pages

### Login

Simple username/password login.

---

### Waiting Room

Players join the single game.

Host configures settings.

---

### Host Control Panel

This page allows complete game setup.

Sections:

#### Match Configuration

* Number of players
* Game mode
* Turn timer
* Rule toggles
* Quick Start
* Team mode

#### Player Assignment

For each connected player:

* Username
* Local or Remote
* Token colors (one or many)
* Team
* Seat order

#### Board Preview

Live preview of the generated board based on current settings.

#### Turn Order Preview

Shows the exact sequence of color turns before the game begins.

#### Validation

Prevent starting if:

* A color is unassigned.
* A color is assigned to multiple players.
* Team assignments are invalid.
* Too few players are connected.
* Required settings are incomplete.

#### Start Match

Once validated, the host starts the game and configuration becomes locked.

---

### Game Screen

Board

Dice

Player list

Current turn

Chat

Reactions

Timer

Settings (Host only)

---

### Victory Screen

Display:

Winner

Winning team (if applicable)

Match duration

Play Again

Return to Configuration

No statistics are stored.

---

# 25. Project Structure

app/

components/

features/

game-engine/

socket/

hooks/

lib/

config/

types/

utils/

public/

---

# 26. Code Quality

Use

TypeScript

Strong typing

Reusable components

SOLID principles

Modular architecture

Game engine independent from UI

Server-authoritative logic

Consistent naming

Error handling

Readable code

---

# 27. Non-Functional Requirements

Performance

* Support up to 8 simultaneous players.
* Smooth gameplay with minimal latency on a local network and acceptable performance over the internet.

Scalability

* Although only one room is supported today, the architecture should make it straightforward to add multiple rooms in the future.

Reliability

* Handle player disconnections gracefully.
* Allow remote players to reconnect to an active game without corrupting the game state.

Security

* Never trust client-side actions.
* Validate all dice rolls, token movements, and turn actions on the server.
* Prevent duplicate requests and invalid moves.

Usability

* A new game should be configurable and ready to start within two minutes.
* The interface should be intuitive enough that first-time players need little or no explanation.

---

# 28. Future Enhancements (Out of Scope)

The architecture should leave room for future additions without requiring major rewrites:

* AI/Bot players
* Multiple game rooms
* Persistent user accounts
* Match history
* Player statistics
* Replay mode
* Spectator mode
* Tournament mode
* Friend lists
* Voice chat
* Leaderboards
* Themes and board skins
* Progressive Web App (PWA)
* Mobile app using React Native

These features are intentionally excluded from Version 1.0.

---

# 29. Deliverables & Development Roadmap

## Phase 1

* Project setup
* Simple login
* Socket.IO integration
* Single room architecture

## Phase 2

* Dynamic board generation
* Core Ludo engine
* Dice and token movement

## Phase 3

* Host Control Panel
* Player assignment
* Team configuration
* Multi-color player support

## Phase 4

* Local multiplayer
* Hybrid multiplayer
* Turn engine
* Rule configuration

## Phase 5

* Chat
* Emoji reactions
* Sound effects
* Animations
* Accessibility improvements

## Phase 6

* Testing
* Performance optimization
* Reconnection handling
* Final polishing
* Documentation

---

# 30. Success Criteria

The project will be considered complete when it meets the following goals:

* Supports 2–8 players with dynamically generated boards.
* Allows local, remote, and hybrid multiplayer in a single match.
* Enables the host to configure all game settings from one control panel.
* Supports custom teams and multi-color player assignments.
* Runs entirely without a database, using only server memory.
* Automatically clears all game data after each match.
* Provides a smooth, responsive, accessible, and enjoyable gameplay experience for a private group of friends.
