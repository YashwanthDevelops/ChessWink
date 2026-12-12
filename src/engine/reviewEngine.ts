import { Chess, type Square } from "chess.js";
import type { MoveClassification } from "@/lib/tokens";
import { evaluateBoardCp, searchTopMoves } from "@/engine/chessEngine";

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
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteEstimatedElo: number;
  blackEstimatedElo: number;
  whitePhases: { opening: number; middlegame: number; endgame: number };
  blackPhases: { opening: number; middlegame: number; endgame: number };
  whiteCounts: Record<MoveClassification, number>;
  blackCounts: Record<MoveClassification, number>;
  medals: GameMedal[];
}

const OPENING_BOOK: readonly { prefix: string[]; name: string }[] = [
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"], name: "Giuoco Piano (Italian)" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"], name: "Two Knights Defense" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bc4"], name: "Italian Game" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Bb5"], name: "Ruy Lopez" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "d4"], name: "Scotch Game" },
  { prefix: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"], name: "Four Knights Game" },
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
  depth?: number;
}): AnalyzedMove {
  const {
    fenBefore,
    fenAfter,
    from,
    to,
    san,
    color,
    ply,
    sanHistory,
    depth = 2,
  } = params;

  const topBefore = searchTopMoves(fenBefore, depth, 95);
  const bestCandidate = topBefore[0] ?? null;
  const secondCandidate = topBefore[1] ?? null;

  const afterChess = new Chess(fenAfter);
  const afterTop = searchTopMoves(fenAfter, Math.max(1, depth - 1), 65);
  const evalBeforeCp = bestCandidate
    ? bestCandidate.scoreWhiteCp
    : evaluateBoardCp(new Chess(fenBefore));
  const evalAfterCp = afterTop[0]
    ? afterTop[0].scoreWhiteCp
    : evaluateBoardCp(afterChess);

  const winBeforeWhite = cpToWinPercent(evalBeforeCp);
  const winAfterWhite = cpToWinPercent(evalAfterCp);

  // Convert to mover's perspective
  const moverWinBefore = color === "w" ? winBeforeWhite : 100 - winBeforeWhite;
  const moverWinAfter = color === "w" ? winAfterWhite : 100 - winAfterWhite;
  const winProbLoss = Math.max(0, moverWinBefore - moverWinAfter);

  const isTopMove =
    bestCandidate !== null &&
    bestCandidate.move.from === from &&
    bestCandidate.move.to === to;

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
        sanHistory.every((s, i) => b.prefix[i] === s)
    );

  // Detect sacrifice for Brilliant !! (material drops on board right after move, yet evaluation stays strong!)
  const staticBefore = evaluateBoardCp(new Chess(fenBefore)) * (color === "w" ? 1 : -1);
  const staticAfter = evaluateBoardCp(afterChess) * (color === "w" ? 1 : -1);
  const sacrificedPiece =
    staticBefore - staticAfter >= 160 &&
    !san.startsWith("O-O") &&
    moverWinAfter >= 58;

  let classification: MoveClassification;
  let coachNote: string;

  if (afterChess.isCheckmate()) {
    classification = "brilliant";
    coachNote = `Checkmate with ${san}! Clinical finish.`;
  } else if (inOpeningBook && winProbLoss < 4) {
    classification = "book";
    coachNote = `Textbook ${detectOpening(sanHistory)} — clean development.`;
  } else if (sacrificedPiece && winProbLoss < 4.5) {
    classification = "brilliant";
    coachNote = `Brilliant sacrifice ${san}! Gives up material to unleash a crushing attack.`;
  } else if (isOnlyGoodMove && winProbLoss < 2.5) {
    classification = "great";
    coachNote = `Great find! ${san} was the only move keeping a decisive edge.`;
  } else if (isTopMove || winProbLoss <= 1.8) {
    classification = "best";
    if (san === "O-O" || san === "O-O-O") {
      coachNote = "Best move — tucks your king into safety and activates the rook.";
    } else if (san.includes("x")) {
      coachNote = `Best move! ${san} wins clean material and keeps momentum.`;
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
      ? `Mistake — lets your opponent equalize. ${bestCandidate.move.san} was much stronger here.`
      : "Mistake — gives away central control.";
  } else {
    // Distinguish Miss (had a huge winning move, didn't lose everything) vs Blunder (dropped into losing)
    if (moverWinBefore >= 78 && moverWinAfter >= 45 && bestCandidate) {
      classification = "miss";
      coachNote = `Missed knockout! ${bestCandidate.move.san} won decisively on the spot.`;
    } else {
      classification = "blunder";
      coachNote = bestCandidate
        ? `Blunder! Allows a sharp counterpunch — ${bestCandidate.move.san} kept you safe.`
        : "Blunder! Leaves a piece or key square undefended.";
    }
  }

  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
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
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
}

function avgAccuracy(list: AnalyzedMove[]): number {
  if (list.length === 0) return 90;
  const sum = list.reduce((acc, m) => acc + moveLossToAccuracy(m.winProbLoss), 0);
  return Number(Math.max(18, Math.min(99.5, sum / list.length)).toFixed(1));
}

export function buildFullReview(moves: AnalyzedMove[]): FullGameReview {
  const sanList = moves.map((m) => m.san);
  const openingName = detectOpening(sanList);
  const evalSeries = [0.2, ...moves.map((m) => m.evalAfterPawns)];

  const whiteMoves = moves.filter((m) => m.color === "w");
  const blackMoves = moves.filter((m) => m.color === "b");

  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  for (const m of whiteMoves) whiteCounts[m.classification]++;
  for (const m of blackMoves) blackCounts[m.classification]++;

  const whiteAccuracy = avgAccuracy(whiteMoves);
  const blackAccuracy = avgAccuracy(blackMoves);

  const calcPhases = (sideMoves: AnalyzedMove[]) => {
    const opening = sideMoves.filter((m) => m.moveNumber <= 8);
    const middle = sideMoves.filter((m) => m.moveNumber > 8 && m.moveNumber <= 24);
    const end = sideMoves.filter((m) => m.moveNumber > 24);
    const overall = Math.round(avgAccuracy(sideMoves));
    return {
      opening: opening.length ? Math.round(avgAccuracy(opening)) : overall,
      middlegame: middle.length ? Math.round(avgAccuracy(middle)) : overall,
      endgame: end.length ? Math.round(avgAccuracy(end)) : overall,
    };
  };

  const estElo = (acc: number) =>
    Math.round(Math.max(350, Math.min(2600, 350 + (acc / 100) * 1950)));

  const medals: GameMedal[] = [];
  if (whiteCounts.brilliant + blackCounts.brilliant > 0) {
    medals.push({
      id: "brilliant",
      title: "Brilliant Move",
      subtitle: "Found a bold tactical strike",
      badge: "!!",
      colorVar: "var(--move-brilliant)",
    });
  }
  if (whiteCounts.blunder === 0 && whiteMoves.length >= 6) {
    medals.push({
      id: "clean",
      title: "Zero Blunders",
      subtitle: "Kept every piece safe",
      badge: "★",
      colorVar: "var(--move-best)",
    });
  }
  if (whiteCounts.great > 0) {
    medals.push({
      id: "sharp",
      title: "Sharp Tactician",
      subtitle: "Spotted the only winning move",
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
    whiteAccuracy,
    blackAccuracy,
    whiteEstimatedElo: estElo(whiteAccuracy),
    blackEstimatedElo: estElo(blackAccuracy),
    whitePhases: calcPhases(whiteMoves),
    blackPhases: calcPhases(blackMoves),
    whiteCounts,
    blackCounts,
    medals,
  };
}

/** Re-analyze an entire PGN string cleanly for saved History review */
export function analyzePgn(pgn: string): FullGameReview {
  const loader = new Chess();
  try {
    loader.loadPgn(pgn);
  } catch {
    return buildFullReview([]);
  }
  const verbose = loader.history({ verbose: true });
  const replay = new Chess();
  const analyzed: AnalyzedMove[] = [];
  const sanHistory: string[] = [];

  for (let i = 0; i < verbose.length; i++) {
    const mv = verbose[i];
    const fenBefore = replay.fen();
    const played = replay.move({
      from: mv.from,
      to: mv.to,
      promotion: mv.promotion,
    });
    if (!played) break;
    sanHistory.push(played.san);
    analyzed.push(
      analyzeSingleMove({
        fenBefore,
        fenAfter: replay.fen(),
        from: played.from,
        to: played.to,
        san: played.san,
        color: played.color,
        ply: i + 1,
        sanHistory: [...sanHistory],
        depth: 1,
      })
    );
  }

  return buildFullReview(analyzed);
}
