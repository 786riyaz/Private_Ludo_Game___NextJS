// Ad-hoc verification for the new team-play rules (majority capture, tie
// = mutual destruction, teammate turn redirect, equivalent-move auto-pick).
// Run with: node scripts/team-rules-test.mjs
import { createGame, applyMove, allMovesEquivalent, nextColorIndex, colorHasWon } from "../lib/gameEngine.js";

let failures = 0;
function check(label, cond) {
if (cond) console.log("✓", label);
else { console.error("✗", label); failures++; }
}

function setupTeamGame() {
const game = createGame({ playerCount: 4, mode: "classic", teamMode: "2teams", safeZones: false });
game.players.push(
{ id: "p1", username: "p1", colors: ["red"], team: "A", isLocal: false, connected: true },
{ id: "p2", username: "p2", colors: ["yellow"], team: "A", isLocal: false, connected: true },
{ id: "p3", username: "p3", colors: ["blue"], team: "B", isLocal: false, connected: true },
{ id: "p4", username: "p4", colors: ["green"], team: "B", isLocal: false, connected: true },
);
game.turn.order = ["red", "blue", "yellow", "green"];
return game;
}
// local-pos-on-a-given-global-cell helper — reads the real per-color arm
// offset from the generated layout instead of assuming a fixed mapping.
function localPosFor(game, color, globalCell) {
const ringLen = game.layout.ringLen;
const off = game.layout.startOffset[color];
return (globalCell - off + ringLen) % ringLen;
}

// 1) Outnumbered: I land with 1 teammate token already present (2 total) vs their 1 -> capture them, no mutual loss.
{
const game = setupTeamGame();
const G = 10;
game.tokens.red[0] = localPosFor(game, "red", G) - 5; // red will roll 5 -> lands on global G
game.tokens.yellow[0] = localPosFor(game, "yellow", G); // teammate already sitting on global G
game.tokens.blue[0] = localPosFor(game, "blue", G); // one rival token on global G
const result = applyMove(game, "red", 0, 5);
check("2v1 (with teammate already there): rival captured", result.tokens.blue[0] === -1);
check("2v1: my team's tokens both survive", result.tokens.red[0] === localPosFor(game, "red", G) && result.tokens.yellow[0] === localPosFor(game, "yellow", G));
}

// 2) Exact tie (1v1, the common case): defender captured, mover survives —
//    landing tokens are never captured by their own capturing move.
{
const game = setupTeamGame();
const G = 20;
game.tokens.red[0] = localPosFor(game, "red", G) - 7;
game.tokens.blue[0] = localPosFor(game, "blue", G); // lone rival, already there
const result = applyMove(game, "red", 0, 7);
check("1v1: pre-existing rival sent home", result.tokens.blue[0] === -1);
check("1v1: the mover survives its own capturing move", result.tokens.red[0] === localPosFor(game, "red", G));
}

// 2b) Tied stacks (2v2): the whole rival stack goes home, my whole stack survives.
{
const game = setupTeamGame();
const G = 5;
game.tokens.red[0] = localPosFor(game, "red", G) - 3;
game.tokens.yellow[0] = localPosFor(game, "yellow", G); // teammate already there
game.tokens.blue[0] = localPosFor(game, "blue", G);
game.tokens.green[0] = localPosFor(game, "green", G); // rival stack of 2
const result = applyMove(game, "red", 0, 3);
check("2v2 tie: whole rival stack sent home", result.tokens.blue[0] === -1 && result.tokens.green[0] === -1);
check("2v2 tie: my whole stack survives", result.tokens.red[0] === localPosFor(game, "red", G) && result.tokens.yellow[0] === localPosFor(game, "yellow", G));
}

// 3) Outnumbered: I land alone (1) against a rival stack of 2 -> no capture, share cell.
{
const game = setupTeamGame();
const G = 30;
game.tokens.red[0] = localPosFor(game, "red", G) - 4;
game.tokens.blue[0] = localPosFor(game, "blue", G);
game.tokens.green[0] = localPosFor(game, "green", G); // second rival team member stacked on same cell
const result = applyMove(game, "red", 0, 4);
check("outnumbered (1v2): no capture at all", result.tokens.blue[0] !== -1 && result.tokens.green[0] !== -1 && result.tokens.red[0] === localPosFor(game, "red", G));
}

// 4) Teammate turn redirect: order is [red, blue, yellow, green]. Once red
//    (team A) finishes, the rotation wrapping back around to red's slot
//    (i.e. stepping forward from green) should hand that slot to yellow
//    (red's still-playing teammate) instead of just wrapping to red.
{
const game = setupTeamGame();
const finished = game.layout.ringLen + 5;
game.tokens.red = [finished, finished, finished, finished]; // red is done
const greenIdx = game.turn.order.indexOf("green");
const idx = nextColorIndex(game, greenIdx);
check("finished color's slot redirects to its living teammate", game.turn.order[idx] === "yellow");
}

// 5) allMovesEquivalent: all tokens still in base -> auto-pickable.
{
const game = createGame({ playerCount: 2, mode: "classic" });
game.tokens.red = [-1, -1, -1, -1];
check("all-in-base counts as equivalent", allMovesEquivalent(game, "red", [0, 1, 2]));
}

// 6) allMovesEquivalent: movable tokens stacked on the same cell -> equivalent.
{
const game = createGame({ playerCount: 2, mode: "classic" });
game.tokens.red = [12, 12, -1, -1];
check("stacked-on-same-cell counts as equivalent", allMovesEquivalent(game, "red", [0, 1]));
}

// 7) allMovesEquivalent: genuinely different positions -> NOT equivalent (real choice required).
{
const game = createGame({ playerCount: 2, mode: "classic" });
game.tokens.red = [12, 20, -1, -1];
check("different cells is NOT equivalent (requires real choice)", !allMovesEquivalent(game, "red", [0, 1]));
}

// 8) The exact reported bug: NO team mode at all, a lone attacker lands
//    next to two same-color enemies already stacked together. It must
//    NOT wipe out the whole stack — real Ludo requires a matching or
//    larger stack of your own to dislodge a blockade like that.
{
const game = createGame({ playerCount: 4, mode: "classic", teamMode: "individual", safeZones: false });
const ringLen = game.layout.ringLen;
const off = game.layout.startOffset;
const localPosFor = (color, G) => (G - off[color] + ringLen) % ringLen;
const G = 5;
game.tokens.blue[0] = localPosFor("blue", G) - 4;
game.tokens.red[0] = localPosFor("red", G);
game.tokens.red[1] = localPosFor("red", G); // 2 reds already stacked on the landing cell
const result = applyMove(game, "blue", 0, 4);
check("solo vs 2-stack (no team mode): neither red is captured", result.tokens.red[0] !== -1 && result.tokens.red[1] !== -1);
check("solo vs 2-stack (no team mode): the blue mover still lands there (shares the cell)", result.tokens.blue[0] === localPosFor("blue", G));
}

// 9) Same setup, but now a second blue joins to match the count — the
//    stack should fall, and the classic lone-vs-lone case must still be
//    an instant capture with no team mode at all.
{
const game = createGame({ playerCount: 4, mode: "classic", teamMode: "individual", safeZones: false });
const ringLen = game.layout.ringLen;
const off = game.layout.startOffset;
const localPosFor = (color, G) => (G - off[color] + ringLen) % ringLen;
const G = 5;
game.tokens.blue[0] = localPosFor("blue", G) - 4;
game.tokens.blue[1] = localPosFor("blue", G); // a blue already there — now 2v2
game.tokens.red[0] = localPosFor("red", G);
game.tokens.red[1] = localPosFor("red", G);
const result = applyMove(game, "blue", 0, 4);
check("2v2 (no team mode): matching stack captures the blockade", result.tokens.red[0] === -1 && result.tokens.red[1] === -1);
}
{
const game = createGame({ playerCount: 2, mode: "classic" });
game.tokens.red[0] = 5;
game.tokens.yellow[0] = 36; // same global ring cell red lands on with a roll of 5
const result = applyMove(game, "red", 0, 5);
check("classic lone-vs-lone (no team mode) is still an instant capture", result.captured.length === 1);
}
process.exit(failures ? 1 : 0);
