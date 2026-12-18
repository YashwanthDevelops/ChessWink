import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  adminDeleteTournament,
  adminStartTournament,
  adminTiebreakMatch,
  createTournament,
  getTournament,
  joinTournament,
} from "../src/lib/tournamentStore";
import { adminSettleRoom, getRoom } from "../src/lib/roomStore";

process.env.CHESSWINK_ROOM_DIR = mkdtempSync(
  join(tmpdir(), "chesswink-tournament-"),
);

test("4-player knockout lobby auto-allocates on 4th join, advances winners to Final, and crowns champion", () => {
  const created = createTournament({
    name: "Friday Night Blitz",
    size: 4,
    whiteBaseSec: 180,
    incSec: 2,
    timeControlLabel: "3 + 2",
    autoStart: true,
  });

  assert.equal(created.status, "lobby");
  assert.equal(created.rounds.length, 2);
  assert.equal(created.rounds[0].label, "Semi-Finals");
  assert.equal(created.rounds[1].label, "Final");

  const p1 = joinTournament({ code: created.code, name: "Yash" });
  const p2 = joinTournament({ code: created.code, name: "Rohan" });
  const p3 = joinTournament({ code: created.code, name: "Arjun" });
  assert.equal(p1.ok && p2.ok && p3.ok, true);
  assert.equal(getTournament(created.code)?.status, "lobby");

  // 4th player triggers auto-allocate & auto-start!
  const p4 = joinTournament({ code: created.code, name: "Priya" });
  assert.equal(p4.ok, true);
  if (!p4.ok) return;

  assert.equal(p4.tournament.status, "active");
  const sf1 = p4.tournament.rounds[0].matches[0];
  const sf2 = p4.tournament.rounds[0].matches[1];
  assert.ok(sf1.roomCode);
  assert.ok(sf2.roomCode);
  assert.equal(getRoom(sf1.roomCode)?.status, "playing");
  assert.equal(getRoom(sf2.roomCode)?.status, "playing");

  // Finish Semi-Final 1 (White wins) & Semi-Final 2 (Black wins)
  adminSettleRoom(sf1.roomCode, "w", "Checkmate");
  adminSettleRoom(sf2.roomCode, "b", "Resignation");

  const afterSemis = getTournament(created.code)!;
  const finalMatch = afterSemis.rounds[1].matches[0];
  assert.equal(finalMatch.whiteName, sf1.whiteName);
  assert.equal(finalMatch.blackName, sf2.blackName);
  assert.ok(finalMatch.roomCode);
  assert.equal(finalMatch.status, "playing");

  // Draw in Final -> enters draw_tiebreak, admin launches tiebreak, then White wins tiebreak
  adminSettleRoom(finalMatch.roomCode, "draw", "Draw agreed");
  const afterDraw = getTournament(created.code)!;
  assert.equal(afterDraw.rounds[1].matches[0].status, "draw_tiebreak");

  const tb = adminTiebreakMatch(created.code, finalMatch.id);
  assert.equal(tb.ok, true);
  if (!tb.ok) return;
  const tbRoom = tb.tournament.rounds[1].matches[0].roomCode!;
  assert.notEqual(tbRoom, finalMatch.roomCode);
  const tbWhiteName = tb.tournament.rounds[1].matches[0].whiteName;

  adminSettleRoom(tbRoom, "w", "Checkmate");
  const done = getTournament(created.code)!;
  assert.equal(done.status, "completed");
  assert.equal(done.championName, tbWhiteName);

  assert.equal(adminDeleteTournament(created.code), true);
  assert.equal(getTournament(created.code), null);
});

test("manual start with 3 players grants a BYE into the Final cleanly", () => {
  const created = createTournament({
    name: "Quick 3P Cup",
    size: 4,
    whiteBaseSec: 180,
    incSec: 2,
    timeControlLabel: "3 + 2",
    autoStart: false,
  });

  joinTournament({ code: created.code, name: "Alice" });
  joinTournament({ code: created.code, name: "Bob" });
  joinTournament({ code: created.code, name: "Cara" });

  const started = adminStartTournament(created.code);
  assert.equal(started.ok, true);
  if (!started.ok) return;

  const sfMatches = started.tournament.rounds[0].matches;
  const byeMatches = sfMatches.filter((m) => m.status === "bye");
  const playingMatches = sfMatches.filter((m) => m.status === "playing");
  assert.equal(byeMatches.length, 1);
  assert.equal(playingMatches.length, 1);

  // BYE player is already placed into the Final slot
  const finalMatch = started.tournament.rounds[1].matches[0];
  assert.ok(finalMatch.whiteName || finalMatch.blackName);
  assert.equal(finalMatch.roomCode, null);

  // Once the 1 playing Semi-Final finishes, Final room spawns automatically
  adminSettleRoom(playingMatches[0].roomCode!, "w", "Checkmate");
  const synced = getTournament(created.code)!;
  assert.ok(synced.rounds[1].matches[0].roomCode);
  assert.equal(synced.rounds[1].matches[0].status, "playing");
});
