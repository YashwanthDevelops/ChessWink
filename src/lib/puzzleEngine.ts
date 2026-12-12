import { Chess, type Square } from "chess.js";
import { TACTICAL_PUZZLES, type TacticalPuzzle } from "./puzzles";

const FILES = "abcdefgh";

function flipSquareColor(sq: Square): Square {
  const rank = Number.parseInt(sq[1], 10);
  return `${sq[0]}${9 - rank}` as Square;
}

function mirrorSquareFile(sq: Square): Square {
  const idx = FILES.indexOf(sq[0]);
  return `${FILES[7 - idx]}${sq[1]}` as Square;
}

function swapCase(ch: string): string {
  const lower = ch.toLowerCase();
  return ch === lower ? ch.toUpperCase() : lower;
}

function flipFenColor(fen: string): string {
  const [board, turn, castling, ep, half, full] = fen.split(" ");
  const flippedBoard = board
    .split("/")
    .reverse()
    .map((rank) => rank.replace(/[a-zA-Z]/g, swapCase))
    .join("/");
  const nextTurn = turn === "w" ? "b" : "w";
  const nextEp = ep && ep !== "-" ? flipSquareColor(ep as Square) : "-";
  return [
    flippedBoard,
    nextTurn,
    castling === "-" ? "-" : "-",
    nextEp,
    half,
    full,
  ].join(" ");
}

function mirrorFenFiles(fen: string): string {
  const [board, turn, castling, ep, half, full] = fen.split(" ");
  const mirroredBoard = board
    .split("/")
    .map((rank) => [...rank].reverse().join(""))
    .join("/");
  const nextEp = ep && ep !== "-" ? mirrorSquareFile(ep as Square) : "-";
  return [
    mirroredBoard,
    turn,
    castling === "-" ? "-" : "-",
    nextEp,
    half,
    full,
  ].join(" ");
}

function validateVariant(
  fen: string,
  solution: TacticalPuzzle["solution"],
  theme: string,
): boolean {
  try {
    const c = new Chess(fen);
    for (const step of solution) {
      if (!c.move(step)) return false;
    }
    if (theme.startsWith("Mate") && !c.isCheckmate()) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates an expanded, 100% legal dynamic puzzle pool (~110+ distinct tactics)
 * by applying color-inversion and horizontal-mirror symmetries to non-castling
 * tactical positions so users play both White and Black perspectives with fresh boards.
 */
function buildDynamicPool(): TacticalPuzzle[] {
  const pool: TacticalPuzzle[] = [...TACTICAL_PUZZLES];

  for (const base of TACTICAL_PUZZLES) {
    const hasCastling = base.fen.split(" ")[2] !== "-";

    // 1. Color-inverted variant (Black to move!)
    if (!hasCastling) {
      const invFen = flipFenColor(base.fen);
      const invSol = base.solution.map((m) => ({
        from: flipSquareColor(m.from),
        to: flipSquareColor(m.to),
        promotion: m.promotion,
      }));
      if (validateVariant(invFen, invSol, base.theme)) {
        pool.push({
          ...base,
          id: `${base.id}-blk`,
          fen: invFen,
          solution: invSol,
          rating: base.rating + 35,
          prompt: base.prompt.replace("White to move", "Black to move"),
          hintText: base.hintText
            .replace(/\bBlack's\b/g, "White's")
            .replace(/\bBlack\b/g, "White")
            .replace(/\b8th rank\b/g, "1st rank")
            .replace(/\b7th rank\b/g, "2nd rank"),
        });
      }
    }

    // 2. Horizontally mirrored variant (White to move, opposite wing!)
    if (!hasCastling) {
      const mirFen = mirrorFenFiles(base.fen);
      const mirSol = base.solution.map((m) => ({
        from: mirrorSquareFile(m.from),
        to: mirrorSquareFile(m.to),
        promotion: m.promotion,
      }));
      if (mirFen !== base.fen && validateVariant(mirFen, mirSol, base.theme)) {
        pool.push({
          ...base,
          id: `${base.id}-mir`,
          fen: mirFen,
          solution: mirSol,
          rating: base.rating + 15,
        });
      }

      // 3. Color-inverted + mirrored (Black to move, opposite wing!)
      const bothFen = mirrorFenFiles(flipFenColor(base.fen));
      const bothSol = base.solution.map((m) => ({
        from: mirrorSquareFile(flipSquareFile(m.from)),
        to: mirrorSquareFile(flipSquareFile(m.to)),
        promotion: m.promotion,
      }));
      if (
        bothFen !== flipFenColor(base.fen) &&
        validateVariant(bothFen, bothSol, base.theme)
      ) {
        pool.push({
          ...base,
          id: `${base.id}-bm`,
          fen: bothFen,
          solution: bothSol,
          rating: base.rating + 50,
          prompt: base.prompt.replace("White to move", "Black to move"),
        });
      }
    }
  }

  return pool;
}

function flipSquareFile(sq: Square): Square {
  return flipSquareColor(sq);
}

export const DYNAMIC_PUZZLE_POOL: readonly TacticalPuzzle[] =
  buildDynamicPool();

/**
 * Picks a fresh, unseen puzzle calibrated to the user's current puzzle rating and theme.
 */
export function pickAdaptivePuzzle(params: {
  targetRating: number;
  theme: string;
  excludeIds: Set<string>;
  rng?: () => number;
}): TacticalPuzzle {
  const { targetRating, theme, excludeIds, rng = Math.random } = params;
  const byTheme =
    theme === "All"
      ? DYNAMIC_PUZZLE_POOL
      : DYNAMIC_PUZZLE_POOL.filter((p) => p.theme === theme);
  const source = byTheme.length > 0 ? byTheme : DYNAMIC_PUZZLE_POOL;

  const unseen = source.filter((p) => !excludeIds.has(p.id));
  const pool = unseen.length > 0 ? unseen : source;

  // Prefer puzzles within ±160 rating points of targetRating
  const near = pool.filter((p) => Math.abs(p.rating - targetRating) <= 160);
  if (near.length > 0) {
    return near[Math.floor(rng() * near.length)];
  }

  // Otherwise choose among the 6 closest in rating
  const sorted = [...pool].sort(
    (a, b) =>
      Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating),
  );
  const top = sorted.slice(0, Math.min(6, sorted.length));
  return top[Math.floor(rng() * top.length)];
}
