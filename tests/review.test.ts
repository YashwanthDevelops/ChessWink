import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzePgn,
  buildFullReview,
  canRetry,
  findLesson,
  resolveRetryMove,
  retryVerdict,
  type AnalyzedMove,
} from "../src/engine/reviewEngine";
import { isCloseAlternative } from "../src/engine/stockfishBridge";

const fen = "7k/8/8/8/8/8/8/KQ6 b - - 0 23";
const pgn = `[SetUp "1"]\n[FEN "${fen}"]\n\n23... Kg7 24. Qf5 *`;

test("a Black-to-move fragment keeps its board, full move numbers and initial evaluation", () => {
  const review = analyzePgn(pgn);
  assert.equal(review.moves[0].fenBefore, fen);
  assert.deepEqual(
    review.moves.map((m) => m.moveNumber),
    [23, 24],
  );
  assert.equal(review.evalSeries[0], review.moves[0].evalBeforePawns);
});

test("imports preserve results and never earn activity, streaks or crowns", async () => {
  const { parsePgnRecord } = await import("../src/lib/importGame");
  const { useDesignStore } = await import("../src/store/useDesignStore");
  const before = useDesignStore.getState();
  for (const [input, result] of [
    [pgn, "unfinished"],
    ["1. e4 e5 1/2-1/2", "draw"],
    ["1. e4 e5 1-0", "loss"],
    ["1. f3 e5 2. g4 Qh4#", "win"],
  ] as const) {
    const parsed = parsePgnRecord(input, "b");
    assert.ok(parsed.ok);
    assert.equal(parsed.record.result, result);
    assert.equal(parsed.record.mode, "import");
    assert.notEqual(parsed.record.opponentName, "?");
    before.saveCompletedGame(parsed.record);
  }
  const after = useDesignStore.getState();
  assert.equal(after.savedGames.length, 4);
  assert.deepEqual(after.activity, before.activity);
  assert.equal(after.streakDays, before.streakDays);
  assert.deepEqual(after.botCrowns, before.botCrowns);
  assert.equal(parsePgnRecord("1. e5", "w").ok, false);
  assert.equal(parsePgnRecord("", "w").ok, false);
});

const move: AnalyzedMove = {
  ...analyzePgn("1. e4").moves[0],
  classification: "mistake",
  bestMoveSan: "d4",
  bestMoveFrom: "d2",
  bestMoveTo: "d4",
  alternativeSan: "Nf3",
  winProbLoss: 12,
  coachNote: "Compare the two positions.",
};

test("lesson picks the biggest loss for the player independent of coach wording", () => {
  const large = { ...move, ply: 3, winProbLoss: 32 };
  const opponent = { ...move, ply: 2, color: "b" as const, winProbLoss: 50 };
  assert.equal(findLesson([move, opponent, large], "w"), large);
  assert.equal(findLesson([opponent], "w"), undefined);
});

test("retry accepts only verified alternatives, the best move or immediate mate", () => {
  assert.equal(retryVerdict(move, "d4"), "best");
  assert.equal(retryVerdict(move, "Nf3"), "good");
  assert.equal(retryVerdict(move, "e4"), null);
  assert.equal(retryVerdict(move, "a3"), null);
  assert.equal(retryVerdict(move, "Qh7#"), "best");
});

test("retry links need a negative move and a distinct best move", () => {
  assert.equal(canRetry(move, "w"), true);
  assert.equal(canRetry({ ...move, color: "b" }, "w"), false);
  assert.equal(canRetry({ ...move, classification: "good" }, "w"), false);
  assert.equal(canRetry({ ...move, bestMoveSan: null }, "w"), false);
  assert.equal(canRetry({ ...move, bestMoveSan: move.san }, "w"), false);
});

test("stale, malformed, and opponent-move retry links resolve to no target", () => {
  const moves = [move, { ...move, ply: 2, color: "b" as const }];
  assert.equal(resolveRetryMove(moves, 1, "w"), moves[0]);
  assert.equal(resolveRetryMove(moves, 0, "w"), undefined);
  assert.equal(resolveRetryMove(moves, -1, "w"), undefined);
  assert.equal(resolveRetryMove(moves, Number.NaN, "w"), undefined);
  assert.equal(resolveRetryMove(moves, 1.5, "w"), undefined);
  assert.equal(resolveRetryMove(moves, 3, "w"), undefined);
  assert.equal(resolveRetryMove(moves, 2, "w"), undefined);
});

test("close alternatives compare mover-side scores conservatively", () => {
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: null },
      { scoreSideCp: 80, mateIn: null },
    ),
    true,
  );
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: null },
      { scoreSideCp: 40, mateIn: null },
    ),
    false,
  );
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: null },
      { scoreSideCp: 130, mateIn: null },
    ),
    false,
  );
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: 3 },
      { scoreSideCp: 90, mateIn: 3 },
    ),
    true,
  );
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: 3 },
      { scoreSideCp: 90, mateIn: 4 },
    ),
    false,
  );
  assert.equal(
    isCloseAlternative(
      { scoreSideCp: 100, mateIn: null },
      { scoreSideCp: 90, mateIn: 3 },
    ),
    false,
  );
});

test("accuracy and phases use the same non-book decisions, starting at eight per side", () => {
  const decisions = Array.from({ length: 8 }, (_, i) => ({
    ...move,
    ply: i * 2 + 1,
  }));
  const book = { ...move, classification: "book" as const, winProbLoss: 0 };
  const short = buildFullReview([book, ...decisions.slice(1)]);
  assert.equal(short.whiteAccuracy, null);
  assert.equal(short.whitePhases.opening, null);
  const full = buildFullReview([book, ...decisions]);
  assert.equal(full.whiteAccuracy, buildFullReview(decisions).whiteAccuracy);
  assert.ok(full.whiteAccuracy !== null);
  assert.equal(full.whiteAccuracy, full.whitePhases.opening);
  assert.equal(full.blackAccuracy, null);
  assert.equal(full.whitePhases.endgame, null);
});
