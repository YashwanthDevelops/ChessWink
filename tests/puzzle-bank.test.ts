import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Chess } from "chess.js";
import { PUZZLE_THEMES } from "../src/lib/puzzles";
import {
  getStepHint,
  hydrateBankEntry,
  parseBankPayload,
  parseLichessDailyPayload,
  pickBankEntry,
  pickDailyBankEntry,
  type CompactPuzzleBankPayload,
} from "../src/lib/puzzleBank";
import { useDesignStore } from "../src/store/useDesignStore";

const rawBank = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/puzzles/tactics-bank.json"), "utf8"),
) as CompactPuzzleBankPayload;
const bankEntries = parseBankPayload(rawBank);

test("curated CC0 puzzle bank has 2,000+ unique, 100% legal real-game puzzles across ratings & themes", () => {
  assert.ok(
    bankEntries.length >= 2000,
    `Expected >= 2000 puzzles, got ${bankEntries.length}`,
  );

  const ids = new Set<string>();
  const fens = new Set<string>();
  let whiteCount = 0;
  let blackCount = 0;
  let multiMoveCount = 0;
  const themeCounts = new Map<string, number>();

  for (const entry of bankEntries) {
    assert.ok(!ids.has(entry.id), `Duplicate puzzle ID: ${entry.id}`);
    ids.add(entry.id);

    const hydrated = hydrateBankEntry(entry);
    assert.ok(hydrated, `Failed to hydrate puzzle ${entry.id}`);
    assert.ok(hydrated.preFen, `${entry.id} missing preFen`);
    assert.ok(hydrated.setupMove, `${entry.id} missing setupMove`);
    assert.ok(hydrated.setupMoveSan, `${entry.id} missing setupMoveSan`);
    assert.ok(!fens.has(hydrated.fen), `Duplicate FEN in ${entry.id}`);
    fens.add(hydrated.fen);

    const chess = new Chess(hydrated.preFen);
    const setupApplied = chess.move(hydrated.setupMove);
    assert.ok(setupApplied, `Illegal setup move in ${entry.id}`);
    assert.equal(chess.fen(), hydrated.fen, `FEN mismatch in ${entry.id}`);

    if (chess.turn() === "w") whiteCount++;
    else blackCount++;

    assert.ok(
      hydrated.solution.length >= 1 && hydrated.solution.length % 2 === 1,
      `Solution must have odd ply count in ${entry.id}`,
    );
    if (hydrated.solution.length >= 3) multiMoveCount++;

    for (const step of hydrated.solution) {
      const moved = chess.move(step);
      assert.ok(moved, `Illegal solution move in ${entry.id}`);
    }
    if (hydrated.theme.startsWith("Mate")) {
      assert.equal(
        chess.isCheckmate(),
        true,
        `Mate puzzle ${entry.id} does not end in checkmate`,
      );
    }

    for (const theme of hydrated.themes ?? [hydrated.theme]) {
      themeCounts.set(theme, (themeCounts.get(theme) ?? 0) + 1);
    }
  }

  // Balanced White & Black perspectives
  assert.ok(whiteCount >= 900, `Expected >= 900 White puzzles, got ${whiteCount}`);
  assert.ok(blackCount >= 900, `Expected >= 900 Black puzzles, got ${blackCount}`);
  // Rich multi-move combinations like Chess.com
  assert.ok(
    multiMoveCount >= 1500,
    `Expected >= 1500 multi-move combinations, got ${multiMoveCount}`,
  );

  // Every theme pill (except "All") has >= 100 verified puzzles
  for (const theme of PUZZLE_THEMES) {
    if (theme === "All") continue;
    const count = themeCounts.get(theme) ?? 0;
    assert.ok(
      count >= 100,
      `Theme "${theme}" only has ${count} puzzles (expected >= 100)`,
    );
  }

  // Rating spread spans beginner (400-700) to master (2100+)
  const minRating = Math.min(...bankEntries.map((e) => e.rating));
  const maxRating = Math.max(...bankEntries.map((e) => e.rating));
  assert.ok(minRating <= 600, `Expected beginner puzzles <= 600, min=${minRating}`);
  assert.ok(maxRating >= 2200, `Expected advanced puzzles >= 2200, max=${maxRating}`);
});

test("pickBankEntry never repeats seen or rated puzzles across sessions and adapts to rating & theme", () => {
  const seenOrder: string[] = [];
  const excluded = new Set<string>();

  // Draw 40 puzzles at rating 1200 — every single one must be distinct!
  let currentId: string | undefined;
  for (let i = 0; i < 40; i++) {
    const picked = pickBankEntry({
      entries: bankEntries,
      targetRating: 1200,
      theme: "All",
      excludeIds: excluded,
      seenOrder,
      currentId,
    });
    assert.ok(picked, `Failed to pick puzzle #${i}`);
    assert.ok(
      !excluded.has(picked.id),
      `Repeated excluded puzzle ${picked.id} on draw #${i}`,
    );
    assert.ok(
      picked.rating >= 850 && picked.rating <= 1550,
      `Out-of-range rating ${picked.rating} for target 1200`,
    );
    excluded.add(picked.id);
    seenOrder.push(picked.id);
    currentId = picked.id;
  }

  // Theme filter returns only puzzles carrying that motif
  const sacrifice = pickBankEntry({
    entries: bankEntries,
    targetRating: 1500,
    theme: "Sacrifice",
    excludeIds: excluded,
    seenOrder,
  });
  assert.ok(sacrifice);
  assert.ok(
    sacrifice.theme === "Sacrifice" || sacrifice.themes.includes("Sacrifice"),
  );

  // When every puzzle in a theme has been seen, recycle oldest without repeating recent ones
  const skewers = bankEntries.filter(
    (e) => e.theme === "Skewer" || e.themes.includes("Skewer"),
  );
  const allSkewerIds = skewers.map((e) => e.id);
  const allExcluded = new Set(allSkewerIds);
  const recentTail = new Set(allSkewerIds.slice(-15));
  const recycled = pickBankEntry({
    entries: bankEntries,
    targetRating: 1300,
    theme: "Skewer",
    excludeIds: allExcluded,
    seenOrder: allSkewerIds,
    currentId: allSkewerIds.at(-1),
  });
  assert.ok(recycled);
  assert.ok(
    !recentTail.has(recycled.id),
    `Recycled puzzle ${recycled.id} was too recent`,
  );
});

test("pickDailyBankEntry is stable for a day and changes on consecutive days", () => {
  const dayA = pickDailyBankEntry(bankEntries, 20500);
  const dayARepeat = pickDailyBankEntry(bankEntries, 20500);
  const dayB = pickDailyBankEntry(bankEntries, 20501);
  const dayC = pickDailyBankEntry(bankEntries, 20502);

  assert.ok(dayA && dayARepeat && dayB && dayC);
  assert.equal(dayA.id, dayARepeat.id);
  assert.notEqual(dayA.id, dayB.id);
  assert.notEqual(dayB.id, dayC.id);
});

test("getStepHint generates piece-aware stage-1 nudge and stage-2 exact move hint", () => {
  const sample = hydrateBankEntry(bankEntries[0])!;
  const hint = getStepHint(sample.fen, sample.solution[0]);
  assert.ok(hint.nudge.includes(sample.solution[0].from));
  assert.ok(!hint.nudge.includes(sample.solution[0].to));
  assert.ok(hint.exact.includes(sample.solution[0].from));
  assert.ok(hint.exact.includes(sample.solution[0].to));
});

test("parseLichessDailyPayload parses a real Lichess daily puzzle cleanly", () => {
  const parsed = parseLichessDailyPayload({
    game: {
      pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6",
    },
    puzzle: {
      id: "testDaily1",
      rating: 1480,
      initialPly: 13,
      solution: ["b1c3", "c6b4", "c3d5"],
      themes: ["pin", "middlegame", "short"],
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.id, "daily-lc-testDaily1");
  assert.equal(parsed.setupMoveSan, "Ke6");
  assert.equal(parsed.solution.length, 3);
  assert.equal(parsed.theme, "Pin");
  assert.equal(parsed.isRealGame, true);
});

test("useDesignStore tracks seenPuzzleIds with deduplication and bounded history", () => {
  const store = useDesignStore;
  const original = store.getState();
  store.setState({ seenPuzzleIds: [] });
  try {
    store.getState().markPuzzleSeen("lc-1");
    store.getState().markPuzzleSeen("lc-2");
    store.getState().markPuzzleSeen("lc-1");
    assert.deepEqual(store.getState().seenPuzzleIds, ["lc-2", "lc-1"]);
  } finally {
    store.setState({ seenPuzzleIds: original.seenPuzzleIds });
  }
});
