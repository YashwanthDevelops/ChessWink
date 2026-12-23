import { Chess, type Square } from "chess.js";
import type { PuzzleStep, TacticalPuzzle } from "./puzzles";
import { explainVerifiedLine, secureRandom } from "./puzzleEngine";

export type CompactBankPuzzle = [
  id: string,
  preFen: string,
  moves: string,
  rating: number,
  primaryThemeIdx: number,
  themeIndices: number[],
  motif: string,
];

export interface CompactPuzzleBankPayload {
  v: number;
  license: string;
  source: string;
  themes: string[];
  puzzles: CompactBankPuzzle[];
}

export interface BankPuzzleEntry {
  id: string;
  preFen: string;
  moves: string;
  rating: number;
  theme: string;
  themes: readonly string[];
  motif: string;
}

const PIECE_NAMES: Record<string, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

const PROMOTION_NAMES: Record<string, string> = {
  q: "Queen",
  r: "Rook",
  b: "Bishop",
  n: "Knight",
};

const MOTIF_TITLES: Record<string, string> = {
  smotheredMate: "Smothered Mate",
  arabianMate: "Arabian Mate",
  anastasiaMate: "Anastasia's Mate",
  bodenMate: "Boden's Mate",
  hookMate: "Hook Mate",
  backRankMate: "Back-Rank Knockout",
  doubleCheck: "Double Check Strike",
  discoveredAttack: "Discovered Attack",
  fork: "Tactical Fork",
  pin: "Pin & Win",
  skewer: "Deadly Skewer",
  sacrifice: "Bold Sacrifice",
  deflection: "Deflection Tactic",
  attraction: "King Attraction",
  clearance: "Clearance Sacrifice",
  interference: "Line Interference",
  xRayAttack: "X-Ray Tactic",
  trappedPiece: "Trapped Piece",
  hangingPiece: "Punish the Blunder",
  capturingDefender: "Remove the Defender",
  exposedKing: "Exposed King Hunt",
  quietMove: "Quiet Killer Move",
  zugzwang: "Zugzwang Squeeze",
  promotion: "Pawn Promotion",
  underPromotion: "Underpromotion Twist",
  enPassant: "En Passant Tactic",
  kingsideAttack: "Kingside Assault",
  queensideAttack: "Queenside Breakthrough",
  endgame: "Endgame Precision",
};

const THEME_FALLBACK_TITLES: Record<string, string> = {
  "Mate in 1": "Checkmate in 1",
  "Mate in 2": "Checkmate in 2",
  "Mate in 3+": "Forced Checkmate",
  Fork: "Tactical Fork",
  Pin: "Pin & Win",
  Skewer: "Deadly Skewer",
  "Discovered Attack": "Discovered Attack",
  Sacrifice: "Bold Sacrifice",
  Deflection: "Deflection Tactic",
  "Back Rank": "Back-Rank Strike",
  Promotion: "Pawn Promotion",
  Endgame: "Endgame Precision",
  "Winning Capture": "Winning Tactic",
};

export function parseUciStep(uci: string): PuzzleStep | null {
  const clean = uci.trim();
  if (clean.length < 4 || clean.length > 5) return null;
  const from = clean.slice(0, 2) as Square;
  const to = clean.slice(2, 4) as Square;
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null;
  const promo = clean.length === 5 ? clean[4].toLowerCase() : undefined;
  if (promo && !["q", "r", "b", "n"].includes(promo)) return null;
  return promo
    ? { from, to, promotion: promo as "q" | "r" | "b" | "n" }
    : { from, to };
}

export function getStepHint(
  fen: string,
  step: PuzzleStep,
): { pieceName: string; nudge: string; exact: string } {
  let pieceName = "piece";
  try {
    const chess = new Chess(fen);
    const piece = chess.get(step.from);
    if (piece) pieceName = PIECE_NAMES[piece.type] ?? "piece";
  } catch {
    // Keep generic fallback if FEN cannot be inspected.
  }

  const promoSuffix = step.promotion
    ? ` and promote to a ${PROMOTION_NAMES[step.promotion] ?? "Queen"}`
    : "";

  return {
    pieceName,
    nudge: `Look closely at your ${pieceName} on ${step.from}.`,
    exact: `Move your ${pieceName} from ${step.from} to ${step.to}${promoSuffix}.`,
  };
}

function titleForEntry(
  theme: string,
  motif: string,
  endsInCheckmate: boolean,
  playerMoves: number,
  firstMoveSan: string,
): string {
  if (motif && MOTIF_TITLES[motif]) {
    if (motif === "fork" && firstMoveSan.includes("+")) return "Royal Fork";
    if (motif === "sacrifice" && firstMoveSan.startsWith("Q"))
      return "Queen Sacrifice";
    return MOTIF_TITLES[motif];
  }
  if (endsInCheckmate) {
    if (playerMoves === 1) return "Checkmate in 1";
    if (playerMoves === 2) return "Checkmate in 2";
    return `Forced Mate in ${playerMoves}`;
  }
  return THEME_FALLBACK_TITLES[theme] ?? "Winning Tactic";
}

export function parseBankPayload(
  payload: CompactPuzzleBankPayload,
): BankPuzzleEntry[] {
  if (!payload || !Array.isArray(payload.puzzles) || !Array.isArray(payload.themes)) {
    return [];
  }
  const themeNames = payload.themes;
  const out: BankPuzzleEntry[] = [];
  for (const row of payload.puzzles) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const [id, preFen, moves, rating, primaryIdx, themeIndices, motif = ""] = row;
    const theme = themeNames[primaryIdx] ?? "Winning Capture";
    const themes = Array.isArray(themeIndices)
      ? themeIndices
          .map((idx) => themeNames[idx])
          .filter((name): name is string => Boolean(name))
      : [theme];
    out.push({
      id,
      preFen,
      moves,
      rating,
      theme,
      themes: themes.length > 0 ? themes : [theme],
      motif: typeof motif === "string" ? motif : "",
    });
  }
  return out;
}

export function hydrateBankEntry(entry: BankPuzzleEntry): TacticalPuzzle | null {
  try {
    const tokens = entry.moves.trim().split(/\s+/);
    if (tokens.length < 2 || tokens.length % 2 !== 0) return null;

    const setupStep = parseUciStep(tokens[0]);
    if (!setupStep) return null;

    const chess = new Chess(entry.preFen);
    const setupApplied = chess.move(setupStep);
    if (!setupApplied) return null;

    const fen = chess.fen();
    const sideToMove = chess.turn() === "b" ? "Black" : "White";
    const opponentSide = chess.turn() === "b" ? "White" : "Black";

    const solution: PuzzleStep[] = [];
    const sanLine: string[] = [];
    for (let i = 1; i < tokens.length; i++) {
      const step = parseUciStep(tokens[i]);
      if (!step) return null;
      const applied = chess.move(step);
      if (!applied) return null;
      solution.push(step);
      sanLine.push(applied.san);
    }

    const endsInCheckmate = chess.isCheckmate();
    const playerMoves = Math.ceil(solution.length / 2);
    const theme =
      entry.theme.startsWith("Mate") && !endsInCheckmate
        ? "Winning Capture"
        : entry.theme;

    const firstHint = getStepHint(fen, solution[0]);
    const title = titleForEntry(
      theme,
      entry.motif,
      endsInCheckmate,
      playerMoves,
      sanLine[0] ?? "",
    );

    const prompt = `${sideToMove} to move · ${opponentSide} played ${setupApplied.san} — find the best response.`;

    return {
      id: entry.id,
      title,
      theme,
      themes: entry.themes,
      rating: entry.rating,
      fen,
      preFen: entry.preFen,
      setupMove: setupStep,
      setupMoveSan: setupApplied.san,
      solution,
      prompt,
      hintText: firstHint.nudge,
      solvedNote: explainVerifiedLine(fen, sanLine, theme),
      motif: entry.motif || undefined,
      isRealGame: true,
    };
  } catch {
    return null;
  }
}

export function pickBankEntry(params: {
  entries: readonly BankPuzzleEntry[];
  targetRating: number;
  theme: string;
  excludeIds: ReadonlySet<string>;
  seenOrder?: readonly string[];
  currentId?: string;
  ratingWindow?: number;
  allowSpread?: boolean;
  rng?: () => number;
}): BankPuzzleEntry | null {
  const {
    entries,
    targetRating,
    theme,
    excludeIds,
    seenOrder = [],
    currentId,
    ratingWindow = 175,
    allowSpread = true,
    rng = secureRandom,
  } = params;

  if (entries.length === 0) return null;

  const byTheme =
    theme === "All"
      ? entries
      : entries.filter(
          (p) => p.theme === theme || p.themes.includes(theme),
        );
  const source = byTheme.length > 0 ? byTheme : entries;

  // First try completely unseen puzzles (excluding current + full history)
  let pool = source.filter(
    (p) => p.id !== currentId && !excludeIds.has(p.id),
  );

  // If the user has genuinely solved every puzzle in this theme, recycle the
  // oldest 30% while keeping the most recent 70% + currentId excluded.
  if (pool.length === 0) {
    const keepRecentCount = Math.min(
      Math.max(10, Math.floor(source.length * 0.7)),
      seenOrder.length,
    );
    const recentBlock = new Set(seenOrder.slice(-keepRecentCount));
    if (currentId) recentBlock.add(currentId);
    pool = source.filter((p) => !recentBlock.has(p.id));
  }
  if (pool.length === 0) {
    pool = source.filter((p) => p.id !== currentId);
  }
  if (pool.length === 0) {
    pool = [...source];
  }

  // Organic Chess.com-style variety in rated mode: mostly near rating,
  // occasionally a slightly harder stretch puzzle or easier warmup.
  let desiredMin = targetRating - ratingWindow;
  let desiredMax = targetRating + ratingWindow;
  if (allowSpread) {
    const roll = rng();
    if (roll < 0.1) {
      desiredMin = targetRating + 110;
      desiredMax = targetRating + 310;
    } else if (roll < 0.18) {
      desiredMin = targetRating - 310;
      desiredMax = targetRating - 110;
    }
  }

  let candidates = pool.filter(
    (p) => p.rating >= desiredMin && p.rating <= desiredMax,
  );
  if (candidates.length === 0) {
    candidates = pool.filter(
      (p) => Math.abs(p.rating - targetRating) <= ratingWindow * 1.6,
    );
  }
  if (candidates.length === 0) {
    candidates = pool.filter(
      (p) => Math.abs(p.rating - targetRating) <= ratingWindow * 3,
    );
  }
  if (candidates.length === 0) {
    const sorted = [...pool].sort(
      (a, b) =>
        Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating),
    );
    candidates = sorted.slice(0, Math.min(18, sorted.length));
  }

  const pickIndex = Math.min(
    candidates.length - 1,
    Math.floor(rng() * candidates.length),
  );
  return candidates[pickIndex] ?? null;
}

function hashDay(day: number): number {
  let h = (day ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickDailyBankEntry(
  entries: readonly BankPuzzleEntry[],
  day: number,
): BankPuzzleEntry | null {
  if (entries.length === 0) return null;
  // Daily puzzles shine in the 950–1900 tactical sweet spot (multi-move combinations)
  const featured = entries.filter((p) => p.rating >= 950 && p.rating <= 1900);
  const pool = featured.length > 0 ? featured : entries;
  return pool[hashDay(day) % pool.length] ?? null;
}

// ============================================================================
// Client-side Bank Cache & Optional Live Daily Puzzle Feed
// ============================================================================

let cachedBank: BankPuzzleEntry[] | null = null;
let inflightBank: Promise<BankPuzzleEntry[]> | null = null;
const cachedDailyByDay = new Map<number, TacticalPuzzle>();

export function getLoadedPuzzleBank(): readonly BankPuzzleEntry[] {
  return cachedBank ?? [];
}

export function isPuzzleBankLoaded(): boolean {
  return cachedBank !== null && cachedBank.length > 0;
}

export function setLoadedPuzzleBankForTest(entries: BankPuzzleEntry[] | null) {
  cachedBank = entries;
  inflightBank = null;
}

export async function loadPuzzleBank(): Promise<readonly BankPuzzleEntry[]> {
  if (cachedBank && cachedBank.length > 0) return cachedBank;
  if (typeof window === "undefined") return [];
  if (inflightBank) return inflightBank;

  inflightBank = fetch("/puzzles/tactics-bank.json", {
    cache: "force-cache",
  })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<CompactPuzzleBankPayload>;
    })
    .then((payload) => {
      const entries = parseBankPayload(payload);
      if (entries.length > 0) cachedBank = entries;
      return entries;
    })
    .catch(() => [])
    .finally(() => {
      inflightBank = null;
    });

  return inflightBank;
}

export function preloadPuzzleBank(): void {
  if (typeof window === "undefined" || cachedBank) return;
  void loadPuzzleBank();
}

interface LichessDailyResponse {
  game?: { pgn?: string };
  puzzle?: {
    id?: string;
    rating?: number;
    initialPly?: number;
    solution?: string[];
    themes?: string[];
  };
}

function mapLichessThemesToPrimary(
  rawThemes: string[],
  playerMoves: number,
  endsInCheckmate: boolean,
): { theme: string; themes: string[]; motif: string } {
  const s = new Set(rawThemes);
  const themes: string[] = [];
  if (endsInCheckmate) {
    themes.push(
      playerMoves === 1
        ? "Mate in 1"
        : playerMoves === 2
          ? "Mate in 2"
          : "Mate in 3+",
    );
  }
  if (s.has("backRankMate")) themes.push("Back Rank");
  if (s.has("fork")) themes.push("Fork");
  if (s.has("pin")) themes.push("Pin");
  if (s.has("skewer")) themes.push("Skewer");
  if (s.has("discoveredAttack") || s.has("doubleCheck"))
    themes.push("Discovered Attack");
  if (s.has("sacrifice") || s.has("attraction")) themes.push("Sacrifice");
  if (s.has("deflection") || s.has("interference") || s.has("clearance"))
    themes.push("Deflection");
  if (s.has("promotion") || s.has("advancedPawn") || s.has("underPromotion"))
    themes.push("Promotion");
  if (s.has("endgame")) themes.push("Endgame");
  if (themes.length === 0) themes.push("Winning Capture");

  const motif =
    Object.keys(MOTIF_TITLES).find((tag) => s.has(tag)) ?? "";

  return { theme: themes[0], themes, motif };
}

export function parseLichessDailyPayload(
  data: LichessDailyResponse,
): TacticalPuzzle | null {
  try {
    const pgn = data.game?.pgn?.trim();
    const pz = data.puzzle;
    if (!pgn || !pz?.id || !Array.isArray(pz.solution) || pz.solution.length === 0) {
      return null;
    }
    const tokens = pgn
      .split(/\s+/)
      .filter((t) => Boolean(t) && !/^\d+\.+$/.test(t) && !/^(\*|1-0|0-1|1\/2-1\/2)$/.test(t));
    const initialPly = pz.initialPly ?? tokens.length - 1;
    if (initialPly < 0 || initialPly >= tokens.length) return null;

    const chess = new Chess();
    for (let i = 0; i < initialPly; i++) {
      if (!chess.move(tokens[i])) return null;
    }
    const preFen = chess.fen();
    const setupApplied = chess.move(tokens[initialPly]);
    if (!setupApplied) return null;
    const setupMove: PuzzleStep = {
      from: setupApplied.from,
      to: setupApplied.to,
      ...(setupApplied.promotion
        ? { promotion: setupApplied.promotion as "q" | "r" | "b" | "n" }
        : {}),
    };
    const fen = chess.fen();
    const sideToMove = chess.turn() === "b" ? "Black" : "White";
    const opponentSide = chess.turn() === "b" ? "White" : "Black";

    const solution: PuzzleStep[] = [];
    const sanLine: string[] = [];
    for (const uci of pz.solution) {
      const step = parseUciStep(uci);
      if (!step) return null;
      const applied = chess.move(step);
      if (!applied) return null;
      solution.push(step);
      sanLine.push(applied.san);
    }

    const endsInCheckmate = chess.isCheckmate();
    const playerMoves = Math.ceil(solution.length / 2);
    const { theme, themes, motif } = mapLichessThemesToPrimary(
      pz.themes ?? [],
      playerMoves,
      endsInCheckmate,
    );
    const firstHint = getStepHint(fen, solution[0]);

    return {
      id: `daily-lc-${pz.id}`,
      title: titleForEntry(
        theme,
        motif,
        endsInCheckmate,
        playerMoves,
        sanLine[0] ?? "",
      ),
      theme,
      themes,
      rating: Math.round(pz.rating ?? 1500),
      fen,
      preFen,
      setupMove,
      setupMoveSan: setupApplied.san,
      solution,
      prompt: `${sideToMove} to move · ${opponentSide} played ${setupApplied.san} — find the winning line.`,
      hintText: firstHint.nudge,
      solvedNote: explainVerifiedLine(fen, sanLine, theme),
      motif: motif || undefined,
      isRealGame: true,
    };
  } catch {
    return null;
  }
}

export async function loadDailyPuzzle(
  day: number,
  bankEntries: readonly BankPuzzleEntry[],
): Promise<TacticalPuzzle | null> {
  const cached = cachedDailyByDay.get(day);
  if (cached) return cached;

  // Try live Lichess Daily Puzzle first (fresh worldwide daily challenge!)
  if (typeof window !== "undefined") {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3200);
    try {
      const res = await fetch("https://lichess.org/api/puzzle/daily", {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (res.ok) {
        const parsed = parseLichessDailyPayload(
          (await res.json()) as LichessDailyResponse,
        );
        if (parsed) {
          cachedDailyByDay.set(day, parsed);
          return parsed;
        }
      }
    } catch {
      // Offline or rate-limited: seamlessly fall back to local CC0 bank below.
    } finally {
      window.clearTimeout(timeout);
    }
  }

  // Deterministic offline fallback from our 2,500+ real-game CC0 bank
  const entry = pickDailyBankEntry(bankEntries, day);
  if (!entry) return null;
  const hydrated = hydrateBankEntry(entry);
  if (hydrated) {
    const dailyTagged: TacticalPuzzle = {
      ...hydrated,
      id: `daily-${day}-${hydrated.id}`,
    };
    cachedDailyByDay.set(day, dailyTagged);
    return dailyTagged;
  }
  return null;
}
