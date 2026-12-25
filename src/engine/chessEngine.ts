import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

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

export interface EvaluatedMove {
  move: Move;
  scoreSideCp: number;
  scoreWhiteCp: number;
}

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

  const pawnRow = byColor === "w" ? tr + 1 : tr - 1;
  for (const dc of [-1, 1]) {
    if (inBounds(pawnRow, tc + dc)) {
      const cell = board[pawnRow][tc + dc];
      if (cell && cell.color === byColor && cell.type === "p") found.push("p");
    }
  }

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
