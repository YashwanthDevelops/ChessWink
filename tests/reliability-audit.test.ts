import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { analyzePgn, estimateGameRating } from "../src/engine/reviewEngine";
import { engineForJob } from "../src/engine/client";
import { ENDGAME_DRILLS } from "../src/lib/endgames";
import {
  acceptsPuzzleMove,
  DYNAMIC_PUZZLE_POOL,
  explainVerifiedLine,
  matchesPuzzleMove,
} from "../src/lib/puzzleEngine";
import {
  BOT_ROSTER,
  MOVE_CLASSIFICATIONS,
  type MoveClassification,
} from "../src/lib/tokens";
import { useDesignStore } from "../src/store/useDesignStore";

test("all 93 generated puzzle variants explain their replayed legal solution", () => {
  const variants = DYNAMIC_PUZZLE_POOL.filter((p) =>
    /-(blk|mir|bm)$/.test(p.id),
  );
  assert.equal(variants.length, 93);
  for (const puzzle of DYNAMIC_PUZZLE_POOL) {
    const chess = new Chess(puzzle.fen);
    const san: string[] = [];
    let last: ReturnType<typeof chess.move> | null = null;
    for (const step of puzzle.solution) {
      const move = chess.move(step);
      assert.ok(move, `${puzzle.id} has an illegal move`);
      san.push(move.san);
      last = move;
    }
    const side = puzzle.fen.split(" ")[1] === "b" ? "Black" : "White";
    const generated = /-(blk|mir|bm)$/.test(puzzle.id);
    if (generated) {
      assert.equal(
        puzzle.prompt,
        `${side} to move · Find the strongest continuation`,
        puzzle.id,
      );
      assert.ok(
        puzzle.hintText.includes(
          `from ${puzzle.solution[0].from} to ${puzzle.solution[0].to}`,
        ),
        puzzle.id,
      );
    }
    assert.ok(
      puzzle.solvedNote.startsWith(`Solution: ${san.join(" ")}.`),
      puzzle.id,
    );
    const nextSide = chess.turn() === "w" ? "White" : "Black";
    const outcome = chess.isCheckmate()
      ? "The final move delivers checkmate."
      : chess.inCheck()
        ? "The final move gives check."
        : last?.promotion
          ? `The final move promotes to a ${last.promotion}.`
          : last?.captured
            ? `The line ends with the legal capture ${last.san}.`
            : `${nextSide} has the move in the resulting position.`;
    assert.ok(puzzle.solvedNote.endsWith(outcome), puzzle.id);
    if (puzzle.theme.startsWith("Mate"))
      assert.equal(chess.isCheckmate(), true);
  }
});

test("a puzzle ID affects rating at most once and hints make it practice", () => {
  const store = useDesignStore;
  const original = store.getState();
  store.setState({ puzzleRating: 900, ratedPuzzleIds: [] });
  try {
    const hintedId = "hinted-challenge";
    assert.equal(
      store.getState().recordPuzzleResult(hintedId, 1100, true, true),
      0,
    );
    assert.equal(store.getState().puzzleRating, 900);
    assert.equal(store.getState().recordPuzzleResult(hintedId, 1100, true), 0);
    assert.equal(store.getState().puzzleRating, 900);

    const missedId = "missed-challenge";
    const firstMiss = store
      .getState()
      .recordPuzzleResult(missedId, 1100, false);
    const afterMiss = store.getState().puzzleRating;
    assert.ok(firstMiss < 0);
    assert.equal(store.getState().recordPuzzleResult(missedId, 1100, false), 0);
    assert.equal(store.getState().recordPuzzleResult(missedId, 1100, true), 0);
    assert.equal(store.getState().puzzleRating, afterMiss);
  } finally {
    store.setState({
      puzzleRating: original.puzzleRating,
      ratedPuzzleIds: original.ratedPuzzleIds,
    });
  }
});

test("puzzle move matching checks promotion choice as well as from and to", () => {
  const promotion = {
    from: "a7" as const,
    to: "a8" as const,
    promotion: "q" as const,
  };
  assert.equal(matchesPuzzleMove(promotion, { from: "a7", to: "a8" }), true);
  assert.equal(
    matchesPuzzleMove(promotion, { from: "a7", to: "a8", promotion: "r" }),
    false,
  );
  assert.equal(
    matchesPuzzleMove(promotion, { from: "a7", to: "a8", promotion: "q" }),
    true,
  );
});

test("a legal mating underpromotion is accepted and explained from its actual SAN", () => {
  const fen = "2k5/P7/2K5/8/8/8/8/8 w - - 0 1";
  const expected = {
    from: "a7" as const,
    to: "a8" as const,
    promotion: "q" as const,
  };
  const actual = { from: "a7" as const, to: "a8" as const, promotion: "r" };
  const chess = new Chess(fen);
  const played = chess.move(actual);
  assert.ok(played);
  assert.equal(played.san, "a8=R#");
  assert.equal(chess.isCheckmate(), true);
  assert.equal(matchesPuzzleMove(expected, actual), false);
  assert.equal(acceptsPuzzleMove(expected, actual, "Mate in 1", true), true);
  assert.equal(acceptsPuzzleMove(expected, actual, "Fork", true), false);
  assert.equal(
    explainVerifiedLine(fen, [played.san], "Mate in 1"),
    "Solution: a8=R#. The final move delivers checkmate.",
  );
});

test("short games do not claim unusually high accuracy or game rating", () => {
  const oneMove = analyzePgn("1. e4");
  assert.ok(
    oneMove.whiteAccuracy < 70,
    `accuracy was ${oneMove.whiteAccuracy}`,
  );

  const counts = Object.fromEntries(
    Object.keys(MOVE_CLASSIFICATIONS).map((key) => [key, 0]),
  ) as Record<MoveClassification, number>;
  const oneMoveRating = estimateGameRating({
    accuracy: 99.5,
    counts,
    moveCount: 1,
    opponentElo: 2400,
    result: "win",
  });
  const fullGameRating = estimateGameRating({
    accuracy: 99.5,
    counts,
    moveCount: 24,
    opponentElo: 2400,
    result: "win",
  });
  assert.ok(oneMoveRating <= 1300, `short-game rating was ${oneMoveRating}`);
  assert.ok(fullGameRating > oneMoveRating);
});

test("every Endgame Drill defender job routes to Stockfish", () => {
  for (const drill of ENDGAME_DRILLS) {
    const bot = { ...BOT_ROSTER.at(-1)!, elo: drill.defenderElo };
    assert.equal(
      engineForJob({ type: "stockfish-bot", fen: drill.fen, bot }),
      "Stockfish 19",
      drill.id,
    );
  }
  assert.equal(
    engineForJob({
      type: "bot",
      fen: ENDGAME_DRILLS[0].fen,
      bot: BOT_ROSTER[0],
    }),
    "Maia 3",
  );
});
