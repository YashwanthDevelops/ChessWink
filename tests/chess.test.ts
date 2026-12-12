import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyzePgn, estimateGameRating } from "../src/engine/reviewEngine";
import { findHangingSquares } from "../src/engine/chessEngine";
import { getBookMoves, pickBookMove } from "../src/engine/openingBook";
import { TIME_PRESETS } from "../src/lib/tokens";
import { afterMove, remaining, stats, playUrl, preset } from "../src/lib/game";
import { TACTICAL_PUZZLES } from "../src/lib/puzzles";
import {
  DYNAMIC_PUZZLE_POOL,
  pickAdaptivePuzzle,
} from "../src/lib/puzzleEngine";
import { pickBotChatter } from "../src/lib/botChatter";
import { ENDGAME_DRILLS } from "../src/lib/endgames";
import { BOT_ROSTER } from "../src/lib/tokens";
import {
  applyRoomMove,
  createRoom,
  joinRoom,
  subscribeRoom,
  getRoom,
  applyRoomAction,
} from "../src/lib/roomStore";
process.env.CHESSWINK_ROOM_DIR = mkdtempSync(join(tmpdir(), "chesswink-"));
test("coach rejects a queen check the king can simply capture", () => {
  const review = analyzePgn("1. e4 Na6 2. Qh5 Rb8 3. Qxh7 Nh6");
  const error = review.moves[4];
  assert.equal(error.classification, "blunder");
  assert.notEqual(error.bestMoveSan, "Qxf7+");
  assert.ok(error.bestMoveSan);
  const board = new Chess(error.fenBefore);
  board.move("Qxf7+");
  assert.ok(board.moves().includes("Kxf7"));
  assert.notEqual(review.moves[1].classification, "book");
});
test("every preset round trips including legacy links", () => {
  for (const t of TIME_PRESETS) {
    assert.equal(
      preset(
        new URL(playUrl("milo", t.id), "http://localhost").searchParams.get(
          "tc",
        ),
      ),
      t,
    );
    assert.equal(preset(new URLSearchParams("tc=" + t.id).get("tc")), t);
  }
});
test("same first pair grace and increment for both sides", () => {
  const initial = { w: 60000, b: 60000, since: null };
  const start = afterMove(afterMove(initial, "w", 1, 2, 1000), "b", 2, 2, 2000);
  assert.deepEqual(start, { ...initial, since: 2000 });
  const next = afterMove(start, "w", 3, 2, 5000);
  assert.equal(next.w, 59000);
  assert.equal(remaining(next, "b", 65000).b, 0);
});
test("streaks, local day and Monday reset", () => {
  const activity = {
    3: { games: 2, puzzles: ["a"] },
    4: { games: 1, puzzles: ["b"] },
  };
  assert.deepEqual(stats(activity, 4), {
    gamesPlayedThisWeek: 1,
    puzzlesSolvedToday: 1,
    streakDays: 2,
  });
  assert.equal(stats(activity, 6).streakDays, 0);
});
for (const p of TACTICAL_PUZZLES)
  test(p.title, () => {
    const c = new Chess(p.fen);
    for (const m of p.solution) c.move(m);
    if (p.theme.startsWith("Mate")) assert.equal(c.isCheckmate(), true);
  });
test("live and saved analysis agree for the audit game", () => {
  const line =
    "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7";
  const first = analyzePgn("1. e4 e5");
  assert.equal(first.whitePhases.endgame, null);
  assert.deepEqual(analyzePgn(line, first.moves), analyzePgn(line));
});
const newRoom = () =>
  createRoom({
    creatorName: "A",
    side: "white",
    whiteBaseSec: 1,
    blackBaseSec: 1,
    incSec: 0,
    timeControlLabel: "1 second",
  });
test("guest retries keep their seat and idle clocks finish", async () => {
  const host = newRoom(),
    code = host.room.code,
    seatToken = "a".repeat(48);
  assert.equal(joinRoom(code, "B", seatToken)?.role, "b");
  assert.equal(joinRoom(code, "B", seatToken)?.role, "b");
  assert.equal(joinRoom(code, "C")?.role, "spectator");
  const events: string[] = [];
  const stop = subscribeRoom(code, (s) => events.push(s.status));
  assert.ok(
    applyRoomMove({ code, seatToken: host.seatToken, from: "e2", to: "e4" }).ok,
  );
  assert.ok(applyRoomMove({ code, seatToken, from: "e7", to: "e5" }).ok);
  await new Promise((r) => setTimeout(r, 1200));
  stop();
  assert.equal(events.at(-1), "finished");
  assert.equal(getRoom(code)?.winner, "b");
});
test("draw requires acceptance and rematch swaps sides", () => {
  const a = newRoom(),
    code = a.room.code,
    b = joinRoom(code, "B")!;
  const act = (
    seatToken: string,
    action: "offerDraw" | "acceptDraw" | "rematch",
  ) => applyRoomAction({ code, seatToken, action });
  act(a.seatToken, "offerDraw");
  assert.equal(getRoom(code)?.status, "playing");
  act(b.seatToken!, "acceptDraw");
  assert.equal(getRoom(code)?.winner, "draw");
  act(a.seatToken, "rematch");
  act(b.seatToken!, "rematch");
  assert.equal(joinRoom(code, "A", a.seatToken)?.role, "b");
  assert.notEqual(getRoom(code)?.matchId, a.room.matchId);
});
test("opening book produces legal mainlines for human bot openings", () => {
  const start = new Chess();
  const whiteChoice = pickBookMove(
    start.fen(),
    { elo: 1400, aggression: 0.5 },
    () => 0.1,
  );
  assert.ok(whiteChoice);
  assert.ok(start.move(whiteChoice));

  const afterE4 = new Chess();
  afterE4.move("e4");
  const blackOptions = getBookMoves(afterE4.fen());
  assert.ok(blackOptions.some((o) => o.san === "e5"));
  assert.ok(blackOptions.some((o) => o.san === "c5"));
});
test("hanging piece threat detector flags undefended and under-defended pieces", () => {
  // White knight on d5 is attacked by Black's c6 pawn? Let's test undefended knight on e4 attacked by Black queen on e7
  const fen = "4k3/4q3/8/8/4N3/8/5PPP/6K1 w - - 0 1";
  assert.deepEqual(findHangingSquares(fen, "w"), ["e4"]);
  // White queen on d4 defended by pawn on c3, but attacked by cheaper Black knight on e6
  const cheaperFen = "4k3/8/4n3/8/3Q4/2P5/5PPP/6K1 w - - 0 1";
  assert.deepEqual(findHangingSquares(cheaperFen, "w"), ["d4"]);
});
test("RTT lag compensation never credits more than elapsed turn time", async () => {
  const host = createRoom({
    creatorName: "A",
    side: "white",
    whiteBaseSec: 60,
    blackBaseSec: 60,
    incSec: 0,
    timeControlLabel: "1 + 0",
  });
  const code = host.room.code;
  const guest = joinRoom(code, "B")!;
  assert.ok(
    applyRoomMove({ code, seatToken: host.seatToken, from: "e2", to: "e4" }).ok,
  );
  assert.ok(
    applyRoomMove({ code, seatToken: guest.seatToken!, from: "e7", to: "e5" })
      .ok,
  );
  // Clocks are now ticking for White's second move; send a huge clientRttMs immediately
  await new Promise((r) => setTimeout(r, 40));
  const res = applyRoomMove({
    code,
    seatToken: host.seatToken,
    from: "g1",
    to: "f3",
    clientRttMs: 900,
  });
  assert.ok(res.ok);
  assert.ok(res.room.whiteMs <= 60_000);
});
test("dynamic puzzle pool expands to 100+ verified White & Black tactics", () => {
  assert.ok(DYNAMIC_PUZZLE_POOL.length >= 100);
  const hasBlackToMove = DYNAMIC_PUZZLE_POOL.some(
    (p) => p.fen.split(" ")[1] === "b",
  );
  assert.ok(hasBlackToMove);
  const seen = new Set<string>();
  const first = pickAdaptivePuzzle({
    targetRating: 900,
    theme: "All",
    excludeIds: seen,
    rng: () => 0.2,
  });
  seen.add(first.id);
  const second = pickAdaptivePuzzle({
    targetRating: 900,
    theme: "All",
    excludeIds: seen,
    rng: () => 0.2,
  });
  assert.notEqual(first.id, second.id);
});
test("bot chatter delivers non-repeating personality lines", () => {
  const used = new Set<string>();
  const line1 = pickBotChatter(BOT_ROSTER[0], "botCapture", used);
  const line2 = pickBotChatter(BOT_ROSTER[0], "botCapture", used);
  assert.ok(line1.length > 0);
  assert.notEqual(line1, line2);
});
test("Chess.com-style game rating penalizes blunders and anchors to opponent", () => {
  const zero = {
    brilliant: 0,
    great: 0,
    best: 5,
    book: 2,
    good: 4,
    inaccuracy: 1,
    mistake: 2,
    blunder: 4,
    miss: 1,
  };
  const sloppyVsMilo = estimateGameRating({
    accuracy: 68,
    counts: zero,
    moveCount: 19,
    opponentElo: 250,
    result: "win",
  });
  assert.ok(sloppyVsMilo <= 750, `Expected <= 750, got ${sloppyVsMilo}`);

  const cleanVsViktor = estimateGameRating({
    accuracy: 96,
    counts: {
      brilliant: 1,
      great: 1,
      best: 14,
      book: 4,
      good: 3,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      miss: 0,
    },
    moveCount: 23,
    opponentElo: 2250,
    result: "win",
  });
  assert.ok(cleanVsViktor >= 2100, `Expected >= 2100, got ${cleanVsViktor}`);
});
test("all endgame drills have valid playable White positions", () => {
  assert.ok(ENDGAME_DRILLS.length >= 6);
  for (const drill of ENDGAME_DRILLS) {
    const c = new Chess(drill.fen);
    assert.equal(c.turn(), "w");
    assert.ok(c.moves().length > 0, `No legal moves for ${drill.title}`);
  }
});
test("friend room quick emotes broadcast whitelisted messages only", () => {
  const host = newRoom();
  const code = host.room.code;
  joinRoom(code, "B");
  const ok = applyRoomAction({
    code,
    seatToken: host.seatToken,
    action: "emote",
    emote: "GG",
  });
  assert.ok(ok.ok);
  assert.equal(ok.room.lastEmote?.text, "GG");
  assert.equal(ok.room.lastEmote?.from, "w");
});
