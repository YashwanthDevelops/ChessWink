import { Chess, type Square } from "chess.js";
import type { BotProfile } from "@/lib/tokens";

export interface BookMoveOption {
  san: string;
  weight: number;
  sharp?: boolean;
}

export interface BookChoice {
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
  san: string;
}

interface OpeningLine {
  moves: readonly string[];
  weight: number;
  sharp?: boolean;
}

/**
 * Curated human opening repertoire across major 1.e4, 1.d4, 1.c4, and 1.Nf3 systems.
 * Compiled into a normalized FEN transposition table at module load so every entry is
 * verified legal by chess.js.
 */
const OPENING_LINES: readonly OpeningLine[] = [
  // 1.e4 e5 — Italian, Two Knights, Ruy Lopez, Scotch, Four Knights, Petrov, Vienna, King's Gambit
  { moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"], weight: 28 },
  { moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6"], weight: 22 },
  { moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "d3", "Nf6"], weight: 18 },
  { moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "d3", "Bc5"], weight: 24 },
  {
    moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5"],
    weight: 16,
    sharp: true,
  },
  { moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"], weight: 26 },
  {
    moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6", "O-O", "Nxe4"],
    weight: 14,
  },
  {
    moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Nf6"],
    weight: 18,
    sharp: true,
  },
  {
    moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Bc5"],
    weight: 14,
  },
  { moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Bb4"], weight: 14 },
  {
    moves: ["e4", "e5", "Nf3", "Nf6", "Nxe5", "d6", "Nf3", "Nxe4"],
    weight: 14,
  },
  { moves: ["e4", "e5", "Nc3", "Nf6", "Bc4", "Nc6", "d3", "Bb4"], weight: 12 },
  {
    moves: ["e4", "e5", "f4", "exf4", "Nf3", "d5", "exd5", "Nf6"],
    weight: 8,
    sharp: true,
  },

  // 1.e4 c5 — Sicilian Defense
  {
    moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6"],
    weight: 26,
    sharp: true,
  },
  {
    moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6"],
    weight: 22,
    sharp: true,
  },
  { moves: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "a6"], weight: 16 },
  { moves: ["e4", "c5", "Nc3", "Nc6", "g3", "g6", "Bg2", "Bg7"], weight: 12 },
  { moves: ["e4", "c5", "c3", "Nf6", "e5", "Nd5", "d4", "cxd4"], weight: 12 },

  // 1.e4 e6 — French Defense
  { moves: ["e4", "e6", "d4", "d5", "Nc3", "Nf6", "e5", "Nfd7"], weight: 16 },
  { moves: ["e4", "e6", "d4", "d5", "Nd2", "Nf6", "e5", "Nfd7"], weight: 12 },
  { moves: ["e4", "e6", "d4", "d5", "e5", "c5", "c3", "Nc6"], weight: 14 },
  { moves: ["e4", "e6", "d4", "d5", "exd5", "exd5", "Nf3", "Nf6"], weight: 10 },

  // 1.e4 c6 — Caro-Kann Defense
  { moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"], weight: 16 },
  { moves: ["e4", "c6", "d4", "d5", "e5", "Bf5", "Nf3", "e6"], weight: 14 },
  { moves: ["e4", "c6", "d4", "d5", "exd5", "cxd5", "Bd3", "Nc6"], weight: 10 },

  // 1.e4 d5 — Scandinavian Defense
  {
    moves: ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "d4", "Nf6"],
    weight: 10,
    sharp: true,
  },
  { moves: ["e4", "d5", "exd5", "Nf6", "d4", "Nxd5", "Nf3", "Bg4"], weight: 8 },

  // 1.d4 d5 — Queen's Gambit, Slav, London System
  { moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Be7"], weight: 24 },
  { moves: ["d4", "d5", "c4", "e6", "Nf3", "Nf6", "Nc3", "Be7"], weight: 18 },
  { moves: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "dxc4"], weight: 18 },
  { moves: ["d4", "d5", "c4", "dxc4", "Nf3", "Nf6", "e3", "e6"], weight: 12 },
  { moves: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3", "Nc6"], weight: 20 },
  { moves: ["d4", "d5", "Bf4", "Bf5", "e3", "e6", "Nf3", "Nf6"], weight: 14 },

  // 1.d4 Nf6 — King's Indian, Nimzo/QGD, London
  {
    moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6"],
    weight: 22,
    sharp: true,
  },
  { moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4", "e3", "O-O"], weight: 18 },
  { moves: ["d4", "Nf6", "c4", "e6", "Nf3", "d5", "Nc3", "Be7"], weight: 16 },
  { moves: ["d4", "Nf6", "Bf4", "d5", "e3", "c5", "c3", "Nc6"], weight: 14 },

  // 1.c4 & 1.Nf3 — English & Reti
  { moves: ["c4", "e5", "Nc3", "Nf6", "Nf3", "Nc6", "g3", "Bb4"], weight: 12 },
  { moves: ["c4", "Nf6", "Nc3", "e6", "Nf3", "d5", "d4", "Be7"], weight: 10 },
  { moves: ["Nf3", "d5", "d4", "Nf6", "c4", "e6", "Nc3", "Be7"], weight: 12 },
  { moves: ["Nf3", "Nf6", "g3", "d5", "Bg2", "e6", "O-O", "Be7"], weight: 10 },
];

export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

function buildOpeningTable(): Map<string, BookMoveOption[]> {
  const table = new Map<string, Map<string, BookMoveOption>>();
  for (const line of OPENING_LINES) {
    const chess = new Chess();
    for (const san of line.moves) {
      const key = normalizeFenKey(chess.fen());
      const applied = chess.move(san);
      if (!applied) break;
      let bucket = table.get(key);
      if (!bucket) {
        bucket = new Map();
        table.set(key, bucket);
      }
      const existing = bucket.get(applied.san);
      if (existing) {
        existing.weight += line.weight;
        if (line.sharp) existing.sharp = true;
      } else {
        bucket.set(applied.san, {
          san: applied.san,
          weight: line.weight,
          sharp: line.sharp,
        });
      }
    }
  }
  const compiled = new Map<string, BookMoveOption[]>();
  for (const [key, bucket] of table) {
    compiled.set(
      key,
      [...bucket.values()].sort((a, b) => b.weight - a.weight),
    );
  }
  return compiled;
}

const BOOK_TABLE = buildOpeningTable();

export function getBookMoves(fen: string): readonly BookMoveOption[] {
  return BOOK_TABLE.get(normalizeFenKey(fen)) ?? [];
}

function plyFromFen(fen: string): number {
  const parts = fen.trim().split(/\s+/);
  const turn = parts[1] === "b" ? 1 : 0;
  const fullMove = Math.max(1, Number.parseInt(parts[5] ?? "1", 10) || 1);
  return (fullMove - 1) * 2 + turn;
}

/**
 * Picks a realistic human opening book move scaled to the bot's ELO and aggression.
 * Returns null if the position is out of book or beyond the bot's opening knowledge depth.
 */
export function pickBookMove(
  fen: string,
  bot: Pick<BotProfile, "elo" | "aggression">,
  rng: () => number = Math.random,
): BookChoice | null {
  const options = getBookMoves(fen);
  if (options.length === 0) return null;

  const ply = plyFromFen(fen);
  const maxBookPly =
    bot.elo <= 300
      ? 2
      : bot.elo <= 500
        ? 3
        : bot.elo <= 750
          ? 4
          : bot.elo <= 1000
            ? 5
            : bot.elo <= 1300
              ? 6
              : 8;

  if (ply >= maxBookPly) return null;

  const useBookProb =
    bot.elo <= 300
      ? 0.65
      : bot.elo <= 500
        ? 0.78
        : bot.elo <= 750
          ? 0.88
          : bot.elo <= 1000
            ? 0.93
            : 0.98;

  if (rng() > useBookProb) return null;

  const weighted = options.map((opt) => {
    let w = opt.weight;
    if (opt.sharp) {
      w *= bot.aggression >= 0.6 ? 1.55 : bot.aggression <= 0.35 ? 0.65 : 1;
    }
    return { opt, w };
  });

  const total = weighted.reduce((acc, item) => acc + item.w, 0);
  if (total <= 0) return null;

  let roll = rng() * total;
  let picked = weighted[0].opt;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) {
      picked = item.opt;
      break;
    }
  }

  const chess = new Chess(fen);
  try {
    const move = chess.move(picked.san);
    if (!move) return null;
    return {
      from: move.from,
      to: move.to,
      promotion: move.promotion as BookChoice["promotion"],
      san: move.san,
    };
  } catch {
    return null;
  }
}
