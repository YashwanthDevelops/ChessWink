import { Chess, DEFAULT_POSITION, type Square } from "chess.js";
import type { MoveClassification } from "@/lib/tokens";
import { evaluateBoardCp } from "./chessEngine";
import { reviewCandidates } from "./evaluate";

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  from: Square;
  to: Square;
  fenBefore: string;
  fenAfter: string;
  evalBeforePawns: number;
  evalAfterPawns: number;
  winProbLoss: number;
  classification: MoveClassification;
  bestMoveFrom: Square | null;
  bestMoveTo: Square | null;
  bestMoveSan: string | null;
  bestLineSan?: string[];
  alternativeSan?: string;
  coachNote: string;
}

export interface GameMedal {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  colorVar: string;
}

export interface FullGameReview {
  openingName: string;
  moves: AnalyzedMove[];
  evalSeries: number[];
  whiteAccuracy: number | null;
  blackAccuracy: number | null;
  whitePhases: PhaseScores;
  blackPhases: PhaseScores;
  whiteDecisions: number;
  blackDecisions: number;
  whiteCounts: Record<MoveClassification, number>;
  blackCounts: Record<MoveClassification, number>;
  medals: GameMedal[];
}

type PhaseScores = Record<ReturnType<typeof classifyMovePhase>, number | null>;
export const MIN_DECISIONS = 8;
export const negative: readonly MoveClassification[] = [
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

export function canRetry(move: AnalyzedMove | undefined, player: "w" | "b") {
  return (
    !!move &&
    move.color === player &&
    negative.includes(move.classification) &&
    !!move.bestMoveSan &&
    move.bestMoveSan !== move.san
  );
}

export function resolveRetryMove(
  moves: AnalyzedMove[],
  ply: number | undefined,
  player: "w" | "b",
) {
  if (!Number.isInteger(ply) || !ply || ply < 1) return undefined;
  const move = moves[ply - 1];
  return canRetry(move, player) ? move : undefined;
}

export function findLesson(moves: AnalyzedMove[], player: "w" | "b") {
  const mine = moves.filter((move) => move.color === player);
  const errors = mine.filter((move) => canRetry(move, player));
  return (
    errors.sort((a, b) => b.winProbLoss - a.winProbLoss)[0] ??
    mine.find(
      (move) =>
        move.classification === "brilliant" || move.classification === "great",
    ) ??
    mine.at(-1)
  );
}

export function retryVerdict(move: AnalyzedMove, san: string) {
  if (san === move.bestMoveSan || san.endsWith("#")) return "best";
  if (san === move.alternativeSan && san !== move.san) return "good";
  return null;
}

export function moveNumber(fen: string) {
  return Number(fen.split(" ")[5]);
}

const OPENING_BOOK: readonly { prefix: string[]; name: string }[] = [
  {
    prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
    name: "Giuoco Piano (Italian)",
  },
  {
    prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"],
    name: "Two Knights Defense",
  },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4"], name: "Italian Game" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bb5"], name: "Ruy Lopez" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "d4"], name: "Scotch Game" },
  {
    prefix: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"],
    name: "Four Knights Game",
  },
  { prefix: ["e4", "e5", "Nf3", "Nf6"], name: "Petrov's Defense" },
  { prefix: ["e4", "e5", "Nc3"], name: "Vienna Game" },
  { prefix: ["e4", "e5", "f4"], name: "King's Gambit" },
  { prefix: ["e4", "e5", "Qh5"], name: "Wayward Queen Attack" },
  { prefix: ["e4", "c5", "Nf3"], name: "Sicilian Defense" },
  { prefix: ["e4", "c5"], name: "Sicilian Defense" },
  { prefix: ["e4", "e6"], name: "French Defense" },
  { prefix: ["e4", "c6"], name: "Caro-Kann Defense" },
  { prefix: ["e4", "d5"], name: "Scandinavian Defense" },
  { prefix: ["d4", "d5", "c4"], name: "Queen's Gambit" },
  { prefix: ["d4", "d5", "Bf4"], name: "London System" },
  { prefix: ["d4", "Nf6", "Bf4"], name: "London System" },
  { prefix: ["d4", "Nf6", "c4", "g6"], name: "King's Indian Defense" },
  { prefix: ["d4", "Nf6", "c4"], name: "Indian Defense" },
  { prefix: ["c4"], name: "English Opening" },
  { prefix: ["Nf3"], name: "Réti Opening" },
  { prefix: ["e4", "e5"], name: "King's Pawn Game" },
  { prefix: ["d4", "d5"], name: "Queen's Pawn Game" },
  { prefix: ["e4"], name: "King's Pawn Opening" },
  { prefix: ["d4"], name: "Queen's Pawn Opening" },
];

export function detectOpening(sanList: string[]): string {
  for (const entry of OPENING_BOOK) {
    if (
      sanList.length >= entry.prefix.length &&
      entry.prefix.every((m, idx) => sanList[idx] === m)
    ) {
      return entry.name;
    }
  }
  return sanList.length > 0 ? "Custom Opening" : "Starting Position";
}

/** Standard Lichess/Chess.com logistic expected win probability (0..100 from White's POV) */
export function cpToWinPercent(cpWhite: number): number {
  const clamped = Math.max(-1800, Math.min(1800, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/** Analyze a single played move with tactical plain-English coaching */
export function analyzeSingleMove(params: {
  fenBefore: string;
  fenAfter: string;
  from: Square;
  to: Square;
  san: string;
  color: "w" | "b";
  ply: number;
  sanHistory: string[];
}): AnalyzedMove {
  const { fenBefore, fenAfter, from, to, san, color, ply, sanHistory } = params;

  const topBefore = reviewCandidates(fenBefore);
  const bestCandidate = topBefore[0] ?? null;
  const secondCandidate = topBefore[1] ?? null;

  const afterChess = new Chess(fenAfter);
  const played = topBefore.find((c) => c.move.san === san);
  const evalBeforeCp = bestCandidate
    ? bestCandidate.scoreWhiteCp
    : evaluateBoardCp(new Chess(fenBefore));
  const evalAfterCp = played
    ? played.scoreWhiteCp
    : evaluateBoardCp(afterChess);

  const winBeforeWhite = cpToWinPercent(evalBeforeCp);
  const winAfterWhite = cpToWinPercent(evalAfterCp);

  // Convert to mover's perspective
  const moverWinBefore = color === "w" ? winBeforeWhite : 100 - winBeforeWhite;
  const moverWinAfter = color === "w" ? winAfterWhite : 100 - winAfterWhite;
  const winProbLoss = Math.max(0, moverWinBefore - moverWinAfter);

  const isTopMove = bestCandidate !== null && bestCandidate.move.san === san;

  const isOnlyGoodMove =
    isTopMove &&
    secondCandidate !== null &&
    bestCandidate.scoreSideCp - secondCandidate.scoreSideCp >= 160;

  // Check if opening book move in first 6 plies
  const inOpeningBook =
    ply <= 6 &&
    OPENING_BOOK.some(
      (b) =>
        sanHistory.length <= b.prefix.length &&
        sanHistory.every((s, i) => b.prefix[i] === s),
    );

  // Only recognize an optional sacrifice that offers mate after acceptance.
  const offered = afterChess.get(to);
  const sacrifice =
    offered &&
    ["q", "r", "b", "n"].includes(offered.type) &&
    !played?.move.captured &&
    isTopMove &&
    topBefore.length > 1 &&
    !afterChess.isGameOver() &&
    afterChess
      .moves({ verbose: true })
      .some(
        (reply) =>
          reply.to === to &&
          reply.captured &&
          new Chess(reply.after).moves().some((m) => m.endsWith("#")),
      );
  let classification: MoveClassification;
  let coachNote: string;

  if (afterChess.isCheckmate()) {
    classification = "best";
    coachNote = `Checkmate with ${san}! Clinical finish.`;
  } else if (inOpeningBook) {
    classification = "book";
    coachNote =
      ply === 1 && san === "e4"
        ? "Your pawn controls d5 and f5, and opens a diagonal for the bishop on f1."
        : ply === 1 && san === "d4"
          ? "Your pawn controls c5 and e5, and opens a diagonal for the bishop on c1."
          : `${san} follows the ${detectOpening(sanHistory)}.`;
  } else if (sacrifice) {
    classification = "brilliant";
    coachNote = `Brilliant sacrifice ${san}! Taking the offered piece allows mate in one.`;
  } else if (isOnlyGoodMove && winProbLoss < 2.5) {
    classification = "great";
    coachNote = `${san} scored well ahead of the alternatives in this position.`;
  } else if (isTopMove || winProbLoss <= 1.8) {
    classification = "best";
    if (san === "O-O" || san === "O-O-O") {
      coachNote =
        "Best move — tucks your king into safety and activates the rook.";
    } else if (san.includes("x")) {
      coachNote = `${san} was one of the strongest captures here.`;
    } else {
      coachNote = `Best move! ${san} improves piece activity right away.`;
    }
  } else if (winProbLoss <= 5.5) {
    classification = "good";
    coachNote = `Solid move (${san}). Keeps your position well-coordinated.`;
  } else if (winProbLoss <= 11) {
    classification = "inaccuracy";
    coachNote = bestCandidate
      ? `Slight inaccuracy — ${bestCandidate.move.san} kept stronger pressure on the position.`
      : "Playable, though a more active square was available.";
  } else if (winProbLoss <= 20) {
    classification = "mistake";
    coachNote = bestCandidate
      ? `Compare this position with ${bestCandidate.move.san}. Try that move on the board.`
      : "Mistake — gives away central control.";
  } else {
    // Distinguish Miss (had a huge winning move, didn't lose everything) vs Blunder (dropped into losing)
    if (moverWinBefore >= 78 && moverWinAfter >= 45 && bestCandidate) {
      classification = "miss";
      coachNote = `You had a stronger continuation with ${bestCandidate.move.san}.`;
    } else {
      classification = "blunder";
      coachNote = bestCandidate
        ? `The position got much worse after ${san}. Try ${bestCandidate.move.san} instead.`
        : "Blunder! Leaves a piece or key square undefended.";
    }
  }

  return {
    ply,
    moveNumber: moveNumber(fenBefore),
    color,
    san,
    from,
    to,
    fenBefore,
    fenAfter,
    evalBeforePawns: Number((evalBeforeCp / 100).toFixed(1)),
    evalAfterPawns: Number((evalAfterCp / 100).toFixed(1)),
    winProbLoss: Number(winProbLoss.toFixed(1)),
    classification,
    bestMoveFrom: bestCandidate?.move.from ?? null,
    bestMoveTo: bestCandidate?.move.to ?? null,
    bestMoveSan: bestCandidate?.move.san ?? null,
    coachNote,
  };
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    book: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    miss: 0,
  };
}

function moveLossToAccuracy(loss: number): number {
  // Smooth Chess.com-like CAPS accuracy curve
  return Math.max(
    0,
    Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669),
  );
}

function avgAccuracy(list: AnalyzedMove[]) {
  if (!list.length) return null;
  const sum = list.reduce(
    (acc, m) => acc + moveLossToAccuracy(m.winProbLoss),
    0,
  );
  return Number(Math.max(18, Math.min(99.5, sum / list.length)).toFixed(1));
}

function scoreSide(moves: AnalyzedMove[]) {
  const decisions = moves.filter((m) => m.classification !== "book");
  const enough = decisions.length >= MIN_DECISIONS;
  const phases: PhaseScores = {
    opening: null,
    middlegame: null,
    endgame: null,
  };
  if (enough) {
    const groups: Record<keyof PhaseScores, AnalyzedMove[]> = {
      opening: [],
      middlegame: [],
      endgame: [],
    };
    for (const move of decisions) groups[classifyMovePhase(move)].push(move);
    for (const phase of ["opening", "middlegame", "endgame"] as const) {
      phases[phase] = avgAccuracy(groups[phase]);
    }
  }
  return {
    accuracy: enough ? avgAccuracy(decisions) : null,
    phases,
    count: decisions.length,
  };
}

function nonPawnMaterial(fen: string): {
  total: number;
  queens: number;
} {
  const boardPart = fen.split(" ")[0] ?? "";
  let total = 0;
  let queens = 0;
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (lower === "q") {
      total += 9;
      queens++;
    } else if (lower === "r") {
      total += 5;
    } else if (lower === "b" || lower === "n") {
      total += 3;
    }
  }
  return { total, queens };
}

/**
 * Chess.com-style Game Phase classification based on actual board material
 * and opening structure (rather than fixed move numbers).
 */
export function classifyMovePhase(
  m: AnalyzedMove,
): "opening" | "middlegame" | "endgame" {
  const { total, queens } = nonPawnMaterial(m.fenBefore);
  // Endgame: <= 26 non-pawn points total, or queens traded with <= 30 points
  if (total <= 26 || (queens === 0 && total <= 30)) {
    return "endgame";
  }
  // Opening: early book/development while almost all pieces remain on the board
  if (
    m.classification === "book" ||
    (m.moveNumber <= 10 && total >= 50 && queens === 2)
  ) {
    return "opening";
  }
  return "middlegame";
}

/**
 * Chess.com-inspired Game Rating estimation:
 * combines CAPS accuracy, explicit blunder/mistake/miss penalties,
 * game result, and opponent rating anchor so blunder-heavy games never inflate to 2000+.
 */
export function estimateGameRating(params: {
  accuracy: number;
  counts: Record<MoveClassification, number>;
  moveCount: number;
  opponentElo?: number;
  result: "win" | "loss" | "draw";
}): number {
  const { accuracy, counts, moveCount, opponentElo, result } = params;
  if (moveCount === 0) return 0;

  const clampedAcc = Math.max(15, Math.min(99.5, accuracy));
  // Realistic accuracy-to-performance base (~400 at 35%, ~1100 at 72%, ~1650 at 86%, ~2250 at 96%)
  let perf = 250 + Math.pow(Math.max(0, clampedAcc - 15) / 85, 1.85) * 2250;

  // Explicit tactical error penalties (scaled gently by game length)
  const lenFactor = Math.max(1, moveCount / 16);
  const errorPenalty =
    (counts.blunder * 175 +
      counts.miss * 95 +
      counts.mistake * 70 +
      counts.inaccuracy * 20) /
    Math.sqrt(lenFactor);
  perf -= errorPenalty;

  // Result adjustment
  const resultShift = result === "win" ? 90 : result === "loss" ? -110 : 0;
  perf += resultShift;

  // Anchor to opponent ELO when known (Chess.com anchors Game Rating to opponent strength)
  if (typeof opponentElo === "number" && opponentElo > 0) {
    const oppAnchor =
      opponentElo + (result === "win" ? 220 : result === "draw" ? 0 : -180);
    perf = perf * 0.58 + oppAnchor * 0.42;
    // Cap maximum rating against very low-rated opponents when blunders occurred
    if (counts.blunder > 0) {
      perf = Math.min(
        perf,
        Math.max(opponentElo + 550, 1450) - counts.blunder * 120,
      );
    }
  } else if (counts.blunder > 0) {
    perf = Math.min(perf, 1850 - counts.blunder * 150);
  }

  // A few moves provide little evidence of playing strength. Apply this after
  // opponent anchoring so a one-move result cannot inherit a high rating.
  const sampleConfidence = Math.min(1, moveCount / 8);
  perf = 1000 + (perf - 1000) * sampleConfidence;

  const rounded = Math.round(perf / 50) * 50;
  return Math.max(100, Math.min(2800, rounded));
}

export function buildFullReview(
  moves: AnalyzedMove[],
  player: "w" | "b" = "w",
): FullGameReview {
  const sanList = moves.map((m) => m.san);
  const openingName =
    moves.length && moves[0].fenBefore !== DEFAULT_POSITION
      ? "Custom position"
      : detectOpening(sanList);
  const evalSeries = [
    moves[0]?.evalBeforePawns ?? 0,
    ...moves.map((m) => m.evalAfterPawns),
  ];

  const whiteMoves = moves.filter((m) => m.color === "w");
  const blackMoves = moves.filter((m) => m.color === "b");

  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  for (const m of whiteMoves) whiteCounts[m.classification]++;
  for (const m of blackMoves) blackCounts[m.classification]++;

  const white = scoreSide(whiteMoves);
  const black = scoreSide(blackMoves);

  const medals: GameMedal[] = [];
  const counts = player === "w" ? whiteCounts : blackCounts;
  if (counts.brilliant > 0) {
    medals.push({
      id: "brilliant",
      title: "Brilliant Move",
      subtitle: "Found a bold tactical strike",
      badge: "!!",
      colorVar: "var(--move-brilliant)",
    });
  }
  if (
    counts.blunder === 0 &&
    (player === "w" ? whiteMoves : blackMoves).length >= 6
  ) {
    medals.push({
      id: "clean",
      title: "Zero Blunders",
      subtitle: "Played at least six moves without a blunder",
      badge: "★",
      colorVar: "var(--move-best)",
    });
  }
  if (counts.great > 0) {
    medals.push({
      id: "sharp",
      title: "Sharp Tactician",
      subtitle: "Found a standout move",
      badge: "!",
      colorVar: "var(--move-great)",
    });
  }
  if (medals.length === 0) {
    medals.push({
      id: "fighter",
      title: "Game Reviewed",
      subtitle: openingName,
      badge: "B",
      colorVar: "var(--move-book)",
    });
  }

  return {
    openingName,
    moves,
    evalSeries,
    whiteAccuracy: white.accuracy,
    blackAccuracy: black.accuracy,
    whiteDecisions: white.count,
    blackDecisions: black.count,
    whitePhases: white.phases,
    blackPhases: black.phases,
    whiteCounts,
    blackCounts,
    medals,
  };
}

/** Re-analyze an entire PGN string cleanly for saved History review */
export function analyzePgn(
  pgn: string,
  previous: AnalyzedMove[] = [],
  player: "w" | "b" = "w",
): FullGameReview {
  const game = new Chess();
  if (pgn) game.loadPgn(pgn);
  const history: string[] = [];
  const moves = game.history({ verbose: true }).map((m, i) => {
    history.push(m.san);
    const cached = previous[i];
    if (
      cached?.fenBefore === m.before &&
      cached.san === m.san &&
      previous.slice(0, i).every((p, j) => p.san === history[j])
    )
      return cached;
    return analyzeSingleMove({
      fenBefore: m.before,
      fenAfter: m.after,
      from: m.from,
      to: m.to,
      san: m.san,
      color: m.color,
      ply: i + 1,
      sanHistory: history,
    });
  });
  return buildFullReview(moves, player);
}
