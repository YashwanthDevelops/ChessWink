import { Chess, type Square } from "chess.js";
import { isSquare } from "./game";
import { TACTICAL_PUZZLES, type TacticalPuzzle } from "./puzzles";

const FILES = "abcdefgh";

export function matchesPuzzleMove(
  expected: TacticalPuzzle["solution"][number],
  actual: { from: Square; to: Square; promotion?: string },
) {
  return (
    expected.from === actual.from &&
    expected.to === actual.to &&
    (!expected.promotion || (actual.promotion ?? "q") === expected.promotion)
  );
}

export function acceptsPuzzleMove(
  expected: TacticalPuzzle["solution"][number],
  actual: { from: Square; to: Square; promotion?: string },
  theme: string,
  endsInCheckmate: boolean,
) {
  return (
    matchesPuzzleMove(expected, actual) ||
    (theme.startsWith("Mate") && endsInCheckmate)
  );
}

function flipSquareColor(sq: Square): Square {
  const flipped = `${sq[0]}${9 - Number.parseInt(sq[1], 10)}`;
  return isSquare(flipped) ? flipped : sq;
}

function mirrorSquareFile(sq: Square): Square {
  const mirrored = `${FILES[7 - FILES.indexOf(sq[0])]}${sq[1]}`;
  return isSquare(mirrored) ? mirrored : sq;
}

function flipFenColor(fen: string): string {
  const [board, turn, , ep, half, full] = fen.split(" ");
  const flippedBoard = board
    .split("/")
    .reverse()
    .map((rank) =>
      rank.replace(/[a-zA-Z]/g, (ch) =>
        ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase(),
      ),
    )
    .join("/");
  const nextTurn = turn === "w" ? "b" : "w";
  const nextEp = isSquare(ep) ? flipSquareColor(ep) : "-";
  return [flippedBoard, nextTurn, "-", nextEp, half, full].join(" ");
}

function mirrorFenFiles(fen: string): string {
  const [board, turn, , ep, half, full] = fen.split(" ");
  const mirroredBoard = board
    .split("/")
    .map((rank) => [...rank].reverse().join(""))
    .join("/");
  const nextEp = isSquare(ep) ? mirrorSquareFile(ep) : "-";
  return [mirroredBoard, turn, "-", nextEp, half, full].join(" ");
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

function verifiedSolutionNote(
  fen: string,
  solution: TacticalPuzzle["solution"],
  theme: string,
): string {
  const chess = new Chess(fen);
  const san: string[] = [];
  for (const step of solution) {
    const move = chess.move(step);
    if (!move) throw new Error(`Illegal puzzle solution in ${fen}`);
    san.push(move.san);
  }
  return explainVerifiedLine(fen, san, theme);
}

export function explainVerifiedLine(
  fen: string,
  lineSan: string[],
  theme: string,
): string {
  const chess = new Chess(fen);
  let lastMove: ReturnType<typeof chess.move> | null = null;
  for (const san of lineSan) {
    const move = chess.move(san);
    if (!move) throw new Error(`Illegal puzzle line in ${fen}: ${san}`);
    lastMove = move;
  }
  if (theme.startsWith("Mate") && !chess.isCheckmate()) {
    throw new Error(`Puzzle solution does not deliver mate in ${fen}`);
  }
  const sideToMove = chess.turn() === "w" ? "White" : "Black";
  const finish = chess.isCheckmate()
    ? "The final move delivers checkmate."
    : chess.inCheck()
      ? "The final move gives check."
      : lastMove?.promotion
        ? `The final move promotes to a ${lastMove.promotion}.`
        : lastMove?.captured
          ? `The line ends with the legal capture ${lastMove.san}.`
          : `${sideToMove} has the move in the resulting position.`;
  return `Solution: ${lineSan.join(" ")}. ${finish}`;
}

function generatedText(
  fen: string,
  solution: TacticalPuzzle["solution"],
  theme: string,
) {
  const side = fen.split(" ")[1] === "b" ? "Black" : "White";
  const first = solution[0];
  if (!first) throw new Error(`Puzzle has no solution line in ${fen}`);
  return {
    prompt: `${side} to move · Find the strongest continuation`,
    hintText: `The verified line moves from ${first.from} to ${first.to}. Inspect that piece and compare the resulting positions.`,
    solvedNote: verifiedSolutionNote(fen, solution, theme),
  };
}

function buildDynamicPool(): TacticalPuzzle[] {
  const pool: TacticalPuzzle[] = TACTICAL_PUZZLES.map((puzzle) => ({
    ...puzzle,
    solvedNote: verifiedSolutionNote(puzzle.fen, puzzle.solution, puzzle.theme),
  }));

  for (const base of TACTICAL_PUZZLES) {
    if (base.fen.split(" ")[2] !== "-") continue;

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
        ...generatedText(invFen, invSol, base.theme),
      });
    }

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
        ...generatedText(mirFen, mirSol, base.theme),
      });
    }

    const bothFen = mirrorFenFiles(invFen);
    const bothSol = base.solution.map((m) => ({
      from: mirrorSquareFile(flipSquareColor(m.from)),
      to: mirrorSquareFile(flipSquareColor(m.to)),
      promotion: m.promotion,
    }));
    if (bothFen !== invFen && validateVariant(bothFen, bothSol, base.theme)) {
      pool.push({
        ...base,
        id: `${base.id}-bm`,
        fen: bothFen,
        solution: bothSol,
        rating: base.rating + 50,
        ...generatedText(bothFen, bothSol, base.theme),
      });
    }
  }

  return pool;
}

export const DYNAMIC_PUZZLE_POOL: readonly TacticalPuzzle[] =
  buildDynamicPool();

export function secureRandom(): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

export function pickAdaptivePuzzle(params: {
  targetRating: number;
  theme: string;
  excludeIds: ReadonlySet<string>;
  seenOrder?: readonly string[];
  currentId?: string;
  rng?: () => number;
}): TacticalPuzzle {
  const {
    targetRating,
    theme,
    excludeIds,
    seenOrder = [],
    currentId,
    rng = secureRandom,
  } = params;
  const byTheme =
    theme === "All"
      ? DYNAMIC_PUZZLE_POOL
      : DYNAMIC_PUZZLE_POOL.filter(
          (p) => p.theme === theme || p.themes?.includes(theme),
        );
  const source = byTheme.length > 0 ? byTheme : DYNAMIC_PUZZLE_POOL;

  let pool = source.filter((p) => p.id !== currentId && !excludeIds.has(p.id));
  if (pool.length === 0 && seenOrder.length > 0) {
    const keepRecent = Math.min(
      Math.max(4, Math.floor(source.length * 0.65)),
      seenOrder.length,
    );
    const recent = new Set(seenOrder.slice(-keepRecent));
    if (currentId) recent.add(currentId);
    pool = source.filter((p) => !recent.has(p.id));
  }
  if (pool.length === 0) {
    pool = source.filter((p) => p.id !== currentId);
  }
  if (pool.length === 0) {
    pool = [...source];
  }

  const near = pool.filter((p) => Math.abs(p.rating - targetRating) <= 160);
  if (near.length > 0) {
    return near[Math.min(near.length - 1, Math.floor(rng() * near.length))];
  }

  const sorted = [...pool].sort(
    (a, b) =>
      Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating),
  );
  const top = sorted.slice(0, Math.min(6, sorted.length));
  return top[Math.min(top.length - 1, Math.floor(rng() * top.length))];
}
