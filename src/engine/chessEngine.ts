import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import type { BotProfile } from "@/lib/tokens";

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// PeSTO-inspired piece-square tables (from White's perspective: rank 8 -> rank 1)
const PST: Record<PieceSymbol, readonly number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 12, 12, 22, 32, 32,
    22, 12, 12, 6, 6, 12, 28, 28, 12, 6, 6, 0, 0, 4, 24, 24, 4, 0, 0, 5, -4, -8,
    2, 2, -8, -4, 5, 5, 10, 10, -22, -22, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 4, 4, 0, -20, -40, -30,
    4, 14, 18, 18, 14, 4, -30, -30, 6, 18, 24, 24, 18, 6, -30, -30, 4, 18, 24,
    24, 18, 4, -30, -30, 6, 14, 18, 18, 14, 6, -30, -40, -20, 0, 6, 6, 0, -20,
    -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 2, 0, 0, 0, 0, 2, -10, -10, 4,
    8, 12, 12, 8, 4, -10, -10, 6, 8, 14, 14, 8, 6, -10, -10, 2, 12, 14, 14, 12,
    2, -10, -10, 10, 10, 12, 12, 10, 10, -10, -10, 8, 2, 2, 2, 2, 8, -10, -20,
    -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 4, 4, 0, 0, 0, 8, 14, 14, 14, 14, 14, 14, 8, -5, 0, 0, 0, 0, 0, 0,
    -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0,
    0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 4, 10, 10, 4, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 6,
    6, 6, 6, 0, -10, -5, 0, 6, 8, 8, 6, 0, -5, 0, 0, 6, 8, 8, 6, 0, -5, -10, 5,
    6, 6, 6, 6, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10,
    -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
    -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40,
    -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20,
    -20, -20, -10, 20, 22, 0, 0, 0, 0, 22, 20, 20, 32, 12, 0, 0, 12, 32, 20,
  ],
};

/** Static evaluation in centipawns from White's perspective */
export function evaluateBoardCp(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? -10000 : 10000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const base = PIECE_VALUES[cell.type];
      const tableIdx = cell.color === "w" ? r * 8 + c : (7 - r) * 8 + c;
      const pos = PST[cell.type][tableIdx];
      if (cell.color === "w") {
        score += base + pos;
      } else {
        score -= base + pos;
      }
    }
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 0) +
      (a.promotion ? 800 : 0) +
      (a.san.includes("+") ? 45 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 0) +
      (b.promotion ? 800 : 0) +
      (b.san.includes("+") ? 45 : 0);
    return scoreB - scoreA;
  });
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  colorSign: number,
  qDepth: number,
  deadline: number,
): number {
  const inCheck = chess.inCheck();
  if (!inCheck) {
    const standPat = evaluateBoardCp(chess) * colorSign;
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  }
  if (qDepth <= 0 || performance.now() >= deadline) {
    return inCheck ? evaluateBoardCp(chess) * colorSign : alpha;
  }

  const allMoves = chess.moves({ verbose: true });
  const captures = orderMoves(
    inCheck
      ? allMoves
      : allMoves.filter((m) => Boolean(m.captured) || Boolean(m.promotion)),
  );

  for (const m of captures) {
    if (performance.now() >= deadline) break;
    chess.move(m);
    const score = -quiescence(
      chess,
      -beta,
      -alpha,
      -colorSign,
      qDepth - 1,
      deadline,
    );
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  colorSign: number,
  deadline: number,
): number {
  if (chess.isGameOver()) {
    return evaluateBoardCp(chess) * colorSign;
  }
  if (depth <= 0 || performance.now() > deadline) {
    return quiescence(chess, alpha, beta, colorSign, 2, deadline);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  let best = -Infinity;

  for (const m of moves) {
    chess.move(m);
    const val = -negamax(chess, depth - 1, -beta, -alpha, -colorSign, deadline);
    chess.undo();
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
    if (performance.now() > deadline) break;
  }
  return best;
}

export interface EvaluatedMove {
  move: Move;
  /** Score in centipawns from the side-to-move's perspective */
  scoreSideCp: number;
  /** Score in centipawns from White's perspective */
  scoreWhiteCp: number;
}

export function searchTopMoves(
  fen: string,
  depth = 2,
  timeBudgetMs = 180,
): EvaluatedMove[] {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return [];

  const colorSign = chess.turn() === "w" ? 1 : -1;
  const deadline = performance.now() + timeBudgetMs;
  const results: EvaluatedMove[] = [];

  for (const m of moves) {
    if (results.length && performance.now() >= deadline) break;
    chess.move(m);
    let scoreSideCp: number;
    if (chess.isCheckmate()) {
      scoreSideCp = 10001;
    } else if (chess.isDraw() || chess.isStalemate()) {
      scoreSideCp = 0;
    } else {
      scoreSideCp = -negamax(
        chess,
        Math.max(0, depth - 1),
        -12000,
        12000,
        -colorSign,
        deadline,
      );
    }
    chess.undo();

    results.push({
      move: m,
      scoreSideCp,
      scoreWhiteCp: scoreSideCp * colorSign,
    });
  }

  results.sort((a, b) => b.scoreSideCp - a.scoreSideCp);
  return results;
}

/**
 * Calibrated ELO Bot Move Selector
 * Models believable human mistakes at 250–1200 ELO and sharp tactical search up to 2250 ELO.
 */
export function pickBotMove(fen: string, bot: BotProfile): Move | null {
  const timeBudget = bot.depth >= 4 ? 420 : bot.depth === 3 ? 260 : 120;
  const candidates = searchTopMoves(fen, Math.min(bot.depth, 3), timeBudget);
  if (candidates.length === 0) return null;

  // Always take mate-in-1 for Intermediate+ bots
  if (bot.elo >= 1100 && candidates[0].scoreSideCp >= 9000) {
    return candidates[0].move;
  }

  // Beginner blunder simulation: occasionally pick a plausible-looking non-optimal move
  if (
    bot.blunderRate > 0 &&
    Math.random() < bot.blunderRate &&
    candidates.length > 2
  ) {
    const poolEnd = Math.min(candidates.length, bot.elo < 500 ? 10 : 6);
    const poolStart = Math.min(1, poolEnd - 1);
    const idx = poolStart + Math.floor(Math.random() * (poolEnd - poolStart));
    return candidates[idx].move;
  }

  // Apply personality + ELO noise across top candidate moves
  const topN = candidates.slice(0, Math.min(8, candidates.length));
  let chosen = topN[0];
  let bestWeighted = -Infinity;

  for (const cand of topN) {
    const noise = (Math.random() * 2 - 1) * bot.noiseCp;
    const aggressionBonus =
      bot.aggression *
      ((cand.move.captured ? 32 : 0) + (cand.move.san.includes("+") ? 28 : 0));
    const weighted = cand.scoreSideCp + noise + aggressionBonus;
    if (weighted > bestWeighted) {
      bestWeighted = weighted;
      chosen = cand;
    }
  }

  return chosen.move;
}

export function getBestHintMove(
  fen: string,
  depth = 2,
): { from: Square; to: Square; san: string; scoreWhiteCp: number } | null {
  const top = searchTopMoves(fen, depth, 180);
  if (top.length === 0) return null;
  return {
    from: top[0].move.from,
    to: top[0].move.to,
    san: top[0].move.san,
    scoreWhiteCp: top[0].scoreWhiteCp,
  };
}

/** Material balance & captured piece lists from FEN */
export function computeMaterial(chess: Chess): {
  whiteCaptured: PieceSymbol[];
  blackCaptured: PieceSymbol[];
  whiteAdvantage: number;
} {
  const startCounts: Record<Exclude<PieceSymbol, "k">, number> = {
    q: 1,
    r: 2,
    b: 2,
    n: 2,
    p: 8,
  };
  const currentW = { q: 0, r: 0, b: 0, n: 0, p: 0 };
  const currentB = { q: 0, r: 0, b: 0, n: 0, p: 0 };

  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.type === "k") continue;
      if (cell.color === "w") currentW[cell.type]++;
      else currentB[cell.type]++;
    }
  }

  const order: Exclude<PieceSymbol, "k">[] = ["q", "r", "b", "n", "p"];
  const whiteCaptured: PieceSymbol[] = [];
  const blackCaptured: PieceSymbol[] = [];
  let wPoints = 0;
  let bPoints = 0;
  const pts: Record<Exclude<PieceSymbol, "k">, number> = {
    q: 9,
    r: 5,
    b: 3,
    n: 3,
    p: 1,
  };

  for (const t of order) {
    wPoints += currentW[t] * pts[t];
    bPoints += currentB[t] * pts[t];
    for (let i = 0; i < Math.max(0, startCounts[t] - currentB[t]); i++) {
      whiteCaptured.push(t);
    }
    for (let i = 0; i < Math.max(0, startCounts[t] - currentW[t]); i++) {
      blackCaptured.push(t);
    }
  }

  return {
    whiteCaptured,
    blackCaptured,
    whiteAdvantage: wPoints - bPoints,
  };
}

const THREAT_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 99,
};

type BoardCell = ReturnType<Chess["board"]>[number][number];

function attackersOfSquare(
  board: BoardCell[][],
  tr: number,
  tc: number,
  byColor: "w" | "b",
): PieceSymbol[] {
  const found: PieceSymbol[] = [];
  const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

  // Pawn attacks (white attacks upward r-1, so white pawn attacking tr is at tr+1)
  const pawnRow = byColor === "w" ? tr + 1 : tr - 1;
  for (const dc of [-1, 1]) {
    if (inBounds(pawnRow, tc + dc)) {
      const cell = board[pawnRow][tc + dc];
      if (cell && cell.color === byColor && cell.type === "p") found.push("p");
    }
  }

  // Knight attacks
  const knightSteps = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ] as const;
  for (const [dr, dc] of knightSteps) {
    const r = tr + dr;
    const c = tc + dc;
    if (inBounds(r, c)) {
      const cell = board[r][c];
      if (cell && cell.color === byColor && cell.type === "n") found.push("n");
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = tr + dr;
      const c = tc + dc;
      if (inBounds(r, c)) {
        const cell = board[r][c];
        if (cell && cell.color === byColor && cell.type === "k")
          found.push("k");
      }
    }
  }

  // Sliding rook/queen rays
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  for (const [dr, dc] of ortho) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const cell = board[r][c];
      if (cell) {
        if (
          cell.color === byColor &&
          (cell.type === "r" || cell.type === "q")
        ) {
          found.push(cell.type);
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Sliding bishop/queen rays
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const;
  for (const [dr, dc] of diag) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const cell = board[r][c];
      if (cell) {
        if (
          cell.color === byColor &&
          (cell.type === "b" || cell.type === "q")
        ) {
          found.push(cell.type);
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return found;
}

/**
 * Finds squares where `side` has a non-king piece that is hanging:
 * attacked by the opponent and either undefended, outnumbered, or attacked by a cheaper piece.
 */
export function findHangingSquares(fen: string, side: "w" | "b"): Square[] {
  const chess = new Chess(fen);
  const board = chess.board();
  const opp: "w" | "b" = side === "w" ? "b" : "w";
  const hanging: Square[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell || cell.color !== side || cell.type === "k") continue;
      const attackers = attackersOfSquare(board, r, c, opp);
      if (attackers.length === 0) continue;
      const defenders = attackersOfSquare(board, r, c, side);
      const lowestAttacker = Math.min(
        ...attackers.map((t) => THREAT_VALUES[t]),
      );
      const pieceValue = THREAT_VALUES[cell.type];
      if (
        defenders.length === 0 ||
        lowestAttacker < pieceValue ||
        attackers.length > defenders.length
      ) {
        hanging.push(cell.square);
      }
    }
  }

  return hanging;
}

/**
 * Detects real pins created by a sliding piece (`b`, `r`, `q`) belonging to `attackerColor`
 * through a single enemy piece onto the enemy king or queen.
 */
export function detectPinArrows(
  fen: string,
  attackerColor: "w" | "b",
  onlyFrom?: Square,
): { from: Square; to: Square }[] {
  const chess = new Chess(fen);
  const board = chess.board();
  const opp: "w" | "b" = attackerColor === "w" ? "b" : "w";
  const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const pins: { from: Square; to: Square }[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell || cell.color !== attackerColor) continue;
      if (onlyFrom && cell.square !== onlyFrom) continue;
      if (cell.type !== "b" && cell.type !== "r" && cell.type !== "q") continue;

      const dirs: readonly (readonly [number, number])[] =
        cell.type === "b"
          ? [
              [-1, -1],
              [-1, 1],
              [1, -1],
              [1, 1],
            ]
          : cell.type === "r"
            ? [
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ]
            : [
                [-1, -1],
                [-1, 1],
                [1, -1],
                [1, 1],
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ];

      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        let shield: BoardCell = null;
        while (inBounds(rr, cc)) {
          const cur = board[rr][cc];
          if (cur) {
            if (!shield) {
              if (cur.color === opp && cur.type !== "k") {
                shield = cur;
              } else {
                break;
              }
            } else {
              if (
                cur.color === opp &&
                (cur.type === "k" ||
                  (cur.type === "q" &&
                    THREAT_VALUES[shield.type] < THREAT_VALUES.q))
              ) {
                pins.push({ from: cell.square, to: cur.square });
              }
              break;
            }
          }
          rr += dr;
          cc += dc;
        }
      }
    }
  }

  return pins;
}
