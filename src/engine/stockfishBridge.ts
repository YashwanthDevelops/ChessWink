"use client";
import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import type { BotProfile, MoveClassification } from "@/lib/tokens";
import {
  buildFullReview,
  cpToWinPercent,
  detectOpening,
  moveNumber,
  type AnalyzedMove,
  type FullGameReview,
} from "./reviewEngine";
import { getBookMoves, pickBookMove } from "./openingBook";
import { getEngineStatus, updateEngineStatus } from "./engineStatus";

/**
 * Fixed single-threaded depth & hash used for canonical game reviews so
 * desktop (multi-threaded) and mobile/Capacitor (single-threaded) players
 * compute the exact same Stockfish 19 evaluations and accuracy for a game.
 */
export const REVIEW_DEPTH = 10;
const REVIEW_HASH_MB = 16;

export interface UciLine {
  multipv: number;
  depth: number;
  uci: string;
  pvUci: string[];
  scoreSideCp: number;
  mateIn: number | null;
  bound: "exact" | "lower" | "upper";
}

interface SearchResult {
  bestUci: string | null;
  lines: UciLine[];
}

interface PositionEval {
  evalWhiteCp: number;
  mateSide: number | null;
  best: {
    from: Square;
    to: Square;
    promotion?: "q" | "r" | "b" | "n";
    san: string;
    pvSan: string[];
    scoreSideCp: number;
    mateIn: number | null;
  } | null;
  second: {
    san: string;
    scoreSideCp: number;
    mateIn: number | null;
  } | null;
}

const PIECE_WORTH: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function parseUciMove(
  chess: Chess,
  uci: string,
): {
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
  san: string;
  move: Move;
} | null {
  if (!uci || uci === "(none)" || uci.length < 4) return null;
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promotion =
    uci.length >= 5 ? (uci[4] as "q" | "r" | "b" | "n") : undefined;
  const copy = new Chess(chess.fen());
  try {
    const move = copy.move({ from, to, promotion });
    if (!move) return null;
    return { from: move.from, to: move.to, promotion, san: move.san, move };
  } catch {
    return null;
  }
}

function mateToCp(mate: number): number {
  if (mate > 0) return Math.max(8500, 10000 - mate * 10);
  return Math.min(-8500, -10000 - mate * 10);
}

class StockfishEngine {
  private readonly forceSingleThread: boolean;
  private readonly hashMb: number;
  private readonly reportStatus: boolean;
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private lineListeners = new Set<(line: string) => void>();
  private highQueue: (() => Promise<void>)[] = [];
  private normalQueue: (() => Promise<void>)[] = [];
  private busy = false;
  private lastMultiPv = 1;
  private lastLimitStrength = false;
  private lastElo = 1500;
  private multiThreaded = false;
  private threads = 1;
  private onCrash: ((err: Error) => void) | null = null;

  constructor(options?: {
    forceSingleThread?: boolean;
    hashMb?: number;
    reportStatus?: boolean;
  }) {
    this.forceSingleThread = Boolean(options?.forceSingleThread);
    this.hashMb = options?.hashMb ?? 32;
    this.reportStatus = options?.reportStatus ?? true;
  }

  private resetWorker(reason?: Error) {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
    this.readyPromise = null;
    this.lineListeners.clear();
    this.lastMultiPv = 1;
    this.lastLimitStrength = false;
    this.lastElo = 1500;
    if (reason && this.onCrash) {
      const cb = this.onCrash;
      this.onCrash = null;
      cb(reason);
    }
  }

  private ensureReady(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      if (typeof window === "undefined" || typeof Worker === "undefined") {
        this.readyPromise = null;
        updateEngineStatus({
          stockfish: "error",
          lastError: "Web Workers unavailable in this browser",
        });
        reject(new Error("Worker unavailable"));
        return;
      }

      const canThread =
        !this.forceSingleThread &&
        typeof crossOriginIsolated !== "undefined" &&
        crossOriginIsolated &&
        typeof SharedArrayBuffer !== "undefined";
      this.multiThreaded = canThread;
      this.threads = canThread
        ? Math.min(4, Math.max(2, navigator.hardwareConcurrency || 2))
        : 1;
      const scriptUrl = canThread
        ? "/stockfish/stockfish-19-lite.js"
        : "/stockfish/stockfish-19-lite-single.js";

      if (this.reportStatus || getEngineStatus().stockfish === "idle") {
        updateEngineStatus({
          stockfish: "loading",
          stockfishThreads: this.threads,
          stockfishLabel: `Loading Stockfish 19…`,
        });
      }

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.resetWorker();
          updateEngineStatus({
            stockfish: "error",
            lastError: "Stockfish 19 initialization timed out",
          });
          reject(new Error("Stockfish init timeout"));
        }
      }, 12000);

      try {
        const w = new Worker(scriptUrl);
        this.worker = w;
        w.onmessage = (ev: MessageEvent) => {
          const text = typeof ev.data === "string" ? ev.data : String(ev.data);
          for (const raw of text.split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) continue;
            for (const fn of this.lineListeners) fn(line);
          }
        };
        w.onerror = () => {
          const err = new Error("Stockfish worker error");
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this.resetWorker();
            updateEngineStatus({
              stockfish: "error",
              lastError: "Stockfish 19 worker failed to start",
            });
            reject(err);
          } else {
            this.resetWorker(err);
            updateEngineStatus({
              stockfish: "error",
              lastError: "Stockfish 19 worker crashed",
            });
          }
        };

        let sawUciOk = false;
        const onInit = (line: string) => {
          if (line === "uciok" && !sawUciOk) {
            sawUciOk = true;
            if (this.multiThreaded) {
              w.postMessage(`setoption name Threads value ${this.threads}`);
            }
            w.postMessage(`setoption name Hash value ${this.hashMb}`);
            w.postMessage("isready");
          } else if (line === "readyok" && sawUciOk && !settled) {
            settled = true;
            clearTimeout(timer);
            this.lineListeners.delete(onInit);
            if (this.reportStatus || getEngineStatus().stockfish !== "ready") {
              updateEngineStatus({
                stockfish: "ready",
                stockfishThreads: this.threads,
                stockfishLabel: this.multiThreaded
                  ? `Stockfish 19 · ${this.threads} threads`
                  : "Stockfish 19",
                lastError: null,
              });
            }
            resolve();
          }
        };
        this.lineListeners.add(onInit);
        w.postMessage("uci");
      } catch (err) {
        clearTimeout(timer);
        this.resetWorker();
        updateEngineStatus({
          stockfish: "error",
          lastError:
            err instanceof Error ? err.message : "Failed to create worker",
        });
        reject(err);
      }
    });
    return this.readyPromise;
  }

  isMultiThreaded(): boolean {
    return this.multiThreaded;
  }

  private enqueue<T>(
    priority: "high" | "normal",
    task: () => Promise<T>,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const wrapped = async () => {
        try {
          resolve(await task());
        } catch (err) {
          reject(err);
        }
      };
      if (priority === "high") this.highQueue.push(wrapped);
      else this.normalQueue.push(wrapped);
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.highQueue.length > 0 || this.normalQueue.length > 0) {
        const next = this.highQueue.shift() ?? this.normalQueue.shift();
        if (next) await next();
      }
    } finally {
      this.busy = false;
    }
  }

  private waitReady(timeoutMs = 4000): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const w = this.worker;
      if (!w) {
        reject(new Error("Stockfish worker closed"));
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.lineListeners.delete(onLine);
          this.resetWorker();
          reject(new Error("Stockfish readyok timed out"));
        }
      }, timeoutMs);
      const onLine = (line: string) => {
        if (line === "readyok" && !settled) {
          settled = true;
          clearTimeout(timer);
          this.lineListeners.delete(onLine);
          resolve();
        }
      };
      this.lineListeners.add(onLine);
      w.postMessage("isready");
    });
  }

  async search(params: {
    fen: string;
    multiPv?: number;
    limitStrength?: boolean;
    elo?: number;
    depth?: number;
    movetimeMs?: number;
    timeoutMs?: number;
    resetGame?: boolean;
    priority: "high" | "normal";
  }): Promise<SearchResult> {
    await this.ensureReady();
    return this.enqueue(params.priority, async () => {
      const w = this.worker;
      if (!w) throw new Error("Stockfish worker closed");

      const multiPv = Math.max(1, params.multiPv ?? 1);
      const limitStrength = Boolean(params.limitStrength);
      const elo = Math.max(
        1320,
        Math.min(3190, Math.round(params.elo ?? 1500)),
      );

      let optionsChanged = false;
      if (multiPv !== this.lastMultiPv) {
        w.postMessage(`setoption name MultiPV value ${multiPv}`);
        this.lastMultiPv = multiPv;
        optionsChanged = true;
      }
      if (limitStrength !== this.lastLimitStrength) {
        w.postMessage(
          `setoption name UCI_LimitStrength value ${limitStrength ? "true" : "false"}`,
        );
        this.lastLimitStrength = limitStrength;
        optionsChanged = true;
      }
      if (limitStrength && elo !== this.lastElo) {
        w.postMessage(`setoption name UCI_Elo value ${elo}`);
        this.lastElo = elo;
        optionsChanged = true;
      }
      if (params.resetGame) {
        w.postMessage("ucinewgame");
        optionsChanged = true;
      }
      if (optionsChanged) {
        await this.waitReady();
      }

      const strictDepth = Boolean(params.depth && params.movetimeMs === undefined);
      const guardMs =
        params.timeoutMs ??
        (params.movetimeMs !== undefined ? params.movetimeMs + 2000 : 20000);

      return new Promise<SearchResult>((resolve, reject) => {
        const byPv = new Map<number, UciLine>();
        let done = false;
        let timedOut = false;

        const finish = (bestUci: string | null) => {
          if (done) return;
          done = true;
          clearTimeout(guard);
          this.onCrash = null;
          this.lineListeners.delete(onLine);
          const lines = [...byPv.values()].sort(
            (a, b) => a.multipv - b.multipv,
          );
          if (timedOut) {
            // Reset worker so any late bestmove cannot resolve the next queued search.
            this.resetWorker();
          }
          if (
            strictDepth &&
            timedOut &&
            (!lines[0] || lines[0].depth < (params.depth ?? 0))
          ) {
            reject(new Error("Stockfish fixed-depth search timed out"));
            return;
          }
          resolve({ bestUci, lines });
        };

        this.onCrash = (err) => {
          if (done) return;
          done = true;
          clearTimeout(guard);
          reject(err);
        };

        const guard = setTimeout(() => {
          timedOut = true;
          w.postMessage("stop");
          setTimeout(() => finish(byPv.get(1)?.uci ?? null), 140);
        }, guardMs);

        const onLine = (line: string) => {
          if (
            line.startsWith("info ") &&
            line.includes(" score ") &&
            line.includes(" pv ")
          ) {
            const depthMatch = /\bdepth (\d+)/.exec(line);
            const pvIdxMatch = /\bmultipv (\d+)/.exec(line);
            const scoreMatch = /\bscore (cp|mate) (-?\d+)/.exec(line);
            const pvFullMatch =
              /\bpv ([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/.exec(
                line,
              );
            if (!depthMatch || !scoreMatch || !pvFullMatch) return;

            const pvUci = pvFullMatch[1].trim().split(/\s+/).slice(0, 5);
            const depth = Number.parseInt(depthMatch[1], 10);
            const multipv = pvIdxMatch ? Number.parseInt(pvIdxMatch[1], 10) : 1;
            const kind = scoreMatch[1];
            const val = Number.parseInt(scoreMatch[2], 10);
            const bound: UciLine["bound"] = line.includes(" upperbound")
              ? "upper"
              : line.includes(" lowerbound")
                ? "lower"
                : "exact";

            const prev = byPv.get(multipv);
            if (prev && prev.depth > depth) return;
            if (
              prev &&
              prev.depth === depth &&
              prev.bound === "exact" &&
              bound !== "exact"
            ) {
              return;
            }

            byPv.set(multipv, {
              multipv,
              depth,
              uci: pvUci[0],
              pvUci,
              scoreSideCp: kind === "mate" ? mateToCp(val) : val,
              mateIn: kind === "mate" ? val : null,
              bound,
            });
          } else if (line.startsWith("bestmove ")) {
            const m = /^bestmove (\S+)/.exec(line);
            finish(m && m[1] !== "(none)" ? m[1] : null);
          }
        };

        this.lineListeners.add(onLine);
        w.postMessage(`position fen ${params.fen}`);
        const goCmd =
          params.depth && params.movetimeMs === undefined
            ? `go depth ${params.depth}`
            : params.depth
              ? `go depth ${params.depth} movetime ${params.movetimeMs}`
              : `go movetime ${params.movetimeMs ?? 400}`;
        w.postMessage(goCmd);
      });
    });
  }
}

let singleton: StockfishEngine | null = null;
function getEngine(): StockfishEngine {
  return (singleton ??= new StockfishEngine());
}

let reviewSingleton: StockfishEngine | null = null;
function getReviewEngine(): StockfishEngine {
  return (reviewSingleton ??= new StockfishEngine({
    forceSingleThread: true,
    hashMb: REVIEW_HASH_MB,
    reportStatus: false,
  }));
}

const evalCache = new Map<string, PositionEval>();
const MAX_EVAL_CACHE = 800;

function cachePositionEval(key: string, value: PositionEval) {
  if (evalCache.size >= MAX_EVAL_CACHE) {
    const oldest = evalCache.keys().next().value;
    if (oldest) evalCache.delete(oldest);
  }
  evalCache.set(key, value);
}

/**
 * Calibrated ELO bot move powered by opening book + Stockfish 19 WASM.
 * Used for 2000+ Master bots (realistic 800–1100ms UCI_LimitStrength) and as
 * backup if Maia 3 fails to initialize.
 */
export async function stockfishPickBotMove(
  fen: string,
  bot: BotProfile,
): Promise<{
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
} | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;
  if (legal.length === 1) {
    return {
      from: legal[0].from,
      to: legal[0].to,
      promotion: legal[0].promotion as "q" | "r" | "b" | "n" | undefined,
    };
  }

  const book = pickBookMove(fen, bot);
  if (book) {
    return { from: book.from, to: book.to, promotion: book.promotion };
  }

  const engine = getEngine();

  if (bot.elo >= 1350) {
    const movetimeMs = bot.elo >= 2200 ? 950 : bot.elo >= 1900 ? 750 : 520;
    const res = await engine.search({
      fen,
      multiPv: 1,
      limitStrength: true,
      elo: bot.elo,
      movetimeMs,
      priority: "high",
    });
    const parsed = res.bestUci ? parseUciMove(chess, res.bestUci) : null;
    if (parsed) {
      return {
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      };
    }
  }

  const pvCount = Math.min(legal.length, 10);
  const res = await engine.search({
    fen,
    multiPv: pvCount,
    limitStrength: false,
    depth: 10,
    movetimeMs: 240,
    priority: "high",
  });

  const candidates = res.lines
    .map((line) => {
      const parsed = parseUciMove(chess, line.uci);
      return parsed ? { ...parsed, line } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (candidates.length === 0) {
    const fallback = res.bestUci ? parseUciMove(chess, res.bestUci) : null;
    const chosen = fallback ?? legal[0];
    return {
      from: chosen.from,
      to: chosen.to,
      promotion: chosen.promotion as "q" | "r" | "b" | "n" | undefined,
    };
  }

  const top = candidates[0];
  if (top.line.mateIn === 1) {
    const mateChance =
      bot.elo >= 900 ? 1 : bot.elo >= 650 ? 0.92 : bot.elo >= 450 ? 0.65 : 0.35;
    if (Math.random() < mateChance) {
      return { from: top.from, to: top.to, promotion: top.promotion };
    }
  }

  const bestCp = top.line.scoreSideCp;
  if (candidates.length > 2 && Math.random() < bot.blunderRate) {
    const maxLoss =
      bot.elo <= 300
        ? 950
        : bot.elo <= 500
          ? 650
          : bot.elo <= 750
            ? 460
            : bot.elo <= 1000
              ? 340
              : 240;
    const minLoss = bot.elo <= 500 ? 120 : 80;
    const blunderPool = candidates.slice(1).filter((c) => {
      const loss = Math.max(0, bestCp - c.line.scoreSideCp);
      return loss >= minLoss && loss <= maxLoss;
    });
    const pool =
      blunderPool.length > 0
        ? blunderPool
        : candidates.slice(1, Math.min(candidates.length, 6));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { from: pick.from, to: pick.to, promotion: pick.promotion };
  }

  const temperature =
    bot.elo <= 300
      ? 230
      : bot.elo <= 500
        ? 165
        : bot.elo <= 750
          ? 115
          : bot.elo <= 1000
            ? 75
            : 48;

  const maxNormalLoss =
    bot.elo <= 300
      ? 420
      : bot.elo <= 500
        ? 300
        : bot.elo <= 750
          ? 210
          : bot.elo <= 1000
            ? 145
            : 95;

  const viable = candidates.filter(
    (c) => Math.max(0, bestCp - c.line.scoreSideCp) <= maxNormalLoss,
  );
  const pool = viable.length > 0 ? viable : [top];

  const scored = pool.map((c) => {
    const loss = Math.max(0, bestCp - c.line.scoreSideCp);
    const captureBonus = c.move.captured ? 34 * bot.aggression : 0;
    const checkBonus = c.san.includes("+") ? 28 * bot.aggression : 0;
    const effScore = -loss + captureBonus + checkBonus;
    return { c, weight: Math.exp(effScore / temperature) };
  });

  const totalW = scored.reduce((acc, s) => acc + s.weight, 0);
  let roll = Math.random() * totalW;
  let picked = scored[0].c;
  for (const s of scored) {
    roll -= s.weight;
    if (roll <= 0) {
      picked = s.c;
      break;
    }
  }
  return { from: picked.from, to: picked.to, promotion: picked.promotion };
}

/**
 * Full-strength Stockfish 19 hint move (depth 14–16).
 */
export async function stockfishHint(fen: string): Promise<{
  from: Square;
  to: Square;
  san: string;
  scoreWhiteCp: number;
} | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;

  const engine = getEngine();
  const res = await engine.search({
    fen,
    multiPv: 1,
    limitStrength: false,
    depth: 15,
    movetimeMs: 420,
    priority: "high",
  });

  const uci = res.bestUci ?? res.lines[0]?.uci;
  const parsed = uci ? parseUciMove(chess, uci) : null;
  if (!parsed) return null;
  const sideSign = chess.turn() === "w" ? 1 : -1;
  const cpSide = res.lines[0]?.scoreSideCp ?? 0;
  return {
    from: parsed.from,
    to: parsed.to,
    san: parsed.san,
    scoreWhiteCp: cpSide * sideSign,
  };
}

async function evaluatePosition(
  fen: string,
  depth: number,
): Promise<PositionEval> {
  // Include fixed depth and full FEN (half-move clock matters for 50-move draws).
  const key = `d${depth}:${fen}`;
  const cached = evalCache.get(key);
  if (cached) return cached;

  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const val: PositionEval = {
      evalWhiteCp: chess.turn() === "w" ? -10000 : 10000,
      mateSide: 0,
      best: null,
      second: null,
    };
    cachePositionEval(key, val);
    return val;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    const val: PositionEval = {
      evalWhiteCp: 0,
      mateSide: null,
      best: null,
      second: null,
    };
    cachePositionEval(key, val);
    return val;
  }

  const legalCount = chess.moves().length;
  const engine = getReviewEngine();
  const res = await engine.search({
    fen,
    multiPv: Math.min(2, legalCount),
    limitStrength: false,
    depth,
    resetGame: true,
    timeoutMs: 20000,
    priority: "normal",
  });

  const sideSign = chess.turn() === "w" ? 1 : -1;
  const line1 = res.lines[0] ?? null;
  const line2 = res.lines[1] ?? null;
  const bestUci = line1?.uci ?? res.bestUci;
  const bestParsed = bestUci ? parseUciMove(chess, bestUci) : null;
  const secondParsed =
    line2 &&
    line1 &&
    line1.bound === "exact" &&
    line2.bound === "exact" &&
    line1.depth === line2.depth
      ? parseUciMove(chess, line2.uci)
      : null;

  // Convert multi-move UCI PV into SAN sequence (up to 4 plies) for "Show best line"
  const pvSan: string[] = [];
  if (line1?.pvUci?.length) {
    const pvChess = new Chess(fen);
    for (const uci of line1.pvUci.slice(0, 4)) {
      const parsed = parseUciMove(pvChess, uci);
      if (!parsed) break;
      pvChess.move({
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      });
      pvSan.push(parsed.san);
    }
  }

  if (!line1 || !bestParsed) throw new Error("No usable Stockfish evaluation");
  const evalWhiteCp = line1.scoreSideCp * sideSign;
  const result: PositionEval = {
    evalWhiteCp,
    mateSide: line1?.mateIn ?? null,
    best: bestParsed
      ? {
          from: bestParsed.from,
          to: bestParsed.to,
          promotion: bestParsed.promotion,
          san: bestParsed.san,
          pvSan: pvSan.length ? pvSan : [bestParsed.san],
          scoreSideCp: line1?.scoreSideCp ?? 0,
          mateIn: line1?.mateIn ?? null,
        }
      : null,
    second: secondParsed
      ? {
          san: secondParsed.san,
          scoreSideCp: line2?.scoreSideCp ?? 0,
          mateIn: line2?.mateIn ?? null,
        }
      : null,
  };
  cachePositionEval(key, result);
  return result;
}

// Compare both lines from the same search, in the mover's perspective.
export function isCloseAlternative(
  best: { scoreSideCp: number; mateIn: number | null },
  second: { scoreSideCp: number; mateIn: number | null },
) {
  if (best.mateIn !== null || second.mateIn !== null)
    return (
      best.mateIn === second.mateIn && best.mateIn !== null && best.mateIn > 0
    );
  const gap = best.scoreSideCp - second.scoreSideCp;
  return (
    gap >= 0 &&
    gap <= 30 &&
    cpToWinPercent(best.scoreSideCp) - cpToWinPercent(second.scoreSideCp) <= 1.8
  );
}

function isTacticalSacrifice(
  afterChess: Chess,
  played: Move,
  moverWinAfter: number,
): boolean {
  if (afterChess.isCheckmate() || moverWinAfter < 64) return false;
  const landed = afterChess.get(played.to);
  if (!landed || landed.type === "p" || landed.type === "k") return false;

  const landedWorth = PIECE_WORTH[landed.type];
  const capturedWorth = played.captured ? PIECE_WORTH[played.captured] : 0;
  if (capturedWorth >= landedWorth) return false;

  const replies = afterChess.moves({ verbose: true });
  return replies.some((r) => r.to === played.to && Boolean(r.captured));
}

/**
 * Deeper Stockfish 19 Game Review (depth 12–15 when multi-threaded).
 */
export async function stockfishAnalyzePgn(
  pgn: string,
  previous: AnalyzedMove[] = [],
  player: "w" | "b" = "w",
  isCancelled: () => boolean = () => false,
  onProgress?: (done: number, total: number) => void,
): Promise<FullGameReview | null> {
  const game = new Chess();
  if (pgn) game.loadPgn(pgn);
  const verbose = game.history({ verbose: true });

  let reuseCount = 0;
  for (let i = 0; i < verbose.length; i++) {
    const cached = previous[i];
    if (
      cached &&
      cached.fenBefore === verbose[i].before &&
      cached.san === verbose[i].san
    ) {
      reuseCount++;
    } else {
      break;
    }
  }

  const depth = REVIEW_DEPTH;

  const moves: AnalyzedMove[] = previous.slice(0, reuseCount);
  const sanHistory = verbose.slice(0, reuseCount).map((m) => m.san);
  onProgress?.(reuseCount, verbose.length);

  for (let i = reuseCount; i < verbose.length; i++) {
    if (isCancelled()) return null;
    const m = verbose[i];
    sanHistory.push(m.san);
    const ply = i + 1;

    const beforeEval = await evaluatePosition(m.before, depth);
    if (isCancelled()) return null;
    const afterEval = await evaluatePosition(m.after, depth);
    if (isCancelled()) return null;
    onProgress?.(ply, verbose.length);

    const afterChess = new Chess(m.after);
    const evalBeforeCp = beforeEval.evalWhiteCp;
    const evalAfterCp = afterEval.evalWhiteCp;

    const winBeforeWhite = cpToWinPercent(evalBeforeCp);
    const winAfterWhite = cpToWinPercent(evalAfterCp);

    const moverWinBefore =
      m.color === "w" ? winBeforeWhite : 100 - winBeforeWhite;
    const moverWinAfter = m.color === "w" ? winAfterWhite : 100 - winAfterWhite;
    const winProbLoss = Math.max(0, moverWinBefore - moverWinAfter);

    const best = beforeEval.best;
    const second = beforeEval.second;
    const isTopMove = best !== null && best.san === m.san;
    const isOnlyGoodMove =
      (isTopMove || winProbLoss <= 1.8) &&
      best !== null &&
      second !== null &&
      best.scoreSideCp - second.scoreSideCp >= 160;

    const bookOptions = ply <= 10 ? getBookMoves(m.before) : [];
    const inBook =
      ply <= 10 &&
      bookOptions.some((opt) => opt.san === m.san) &&
      winProbLoss <= 4.5;

    const brilliant =
      !inBook &&
      (isTopMove || winProbLoss <= 2.2) &&
      isTacticalSacrifice(afterChess, m, moverWinAfter);

    let classification: MoveClassification;
    let coachNote: string;

    if (afterChess.isCheckmate()) {
      classification = "best";
      coachNote = `Checkmate with ${m.san}! Clinical finish.`;
    } else if (inBook) {
      classification = "book";
      const opening = detectOpening(sanHistory);
      coachNote =
        ply === 1 && m.san === "e4"
          ? "Controls d5 and f5 and immediately opens diagonals for your bishop and queen."
          : ply === 1 && m.san === "d4"
            ? "Claims central space on c5 and e5 while opening the c1 bishop's diagonal."
            : opening !== "Custom Opening"
              ? `${m.san} follows textbook ${opening} theory.`
              : `${m.san} is a solid classical opening move.`;
    } else if (brilliant) {
      classification = "brilliant";
      coachNote = `Brilliant sacrifice ${m.san}! Offering material here creates an unstoppable initiative.`;
    } else if (isOnlyGoodMove && winProbLoss <= 2.5) {
      classification = "great";
      coachNote =
        best?.mateIn && best.mateIn > 0
          ? `Great find! ${m.san} forces mate in ${best.mateIn}.`
          : `Great move! ${m.san} was the only move that keeps your advantage.`;
    } else if (isTopMove || winProbLoss <= 1.8) {
      classification = "best";
      if (best?.mateIn && best.mateIn > 0) {
        coachNote = `Best move — ${m.san} keeps a forced mate in ${best.mateIn}.`;
      } else if (m.san === "O-O" || m.san === "O-O-O") {
        coachNote =
          "Best move — tucks your king into safety and connects your rooks.";
      } else if (m.captured) {
        coachNote = `Best move! ${m.san} wins key material cleanly.`;
      } else {
        coachNote = `Best move! ${m.san} is Stockfish's top choice here.`;
      }
    } else if (winProbLoss <= 5.5) {
      classification = "good";
      coachNote = best
        ? `Solid move (${m.san}). Keeps your position well-coordinated alongside ${best.san}.`
        : `Solid move (${m.san}). Keeps your position steady.`;
    } else if (winProbLoss <= 11) {
      classification = "inaccuracy";
      coachNote = best
        ? `Slight inaccuracy — ${best.san} kept stronger pressure on the position.`
        : "Slight inaccuracy — a more active square was available.";
    } else if (winProbLoss <= 20) {
      classification = "mistake";
      coachNote =
        best?.mateIn && best.mateIn > 0
          ? `Missed a forced mate in ${best.mateIn} starting with ${best.san}.`
          : best
            ? `Mistake — ${best.san} gave you a much healthier position. Try it on the board.`
            : "Mistake — hands initiative back to your opponent.";
    } else {
      const allowedMate = afterEval.mateSide !== null && afterEval.mateSide > 0;
      if (moverWinBefore >= 76 && moverWinAfter >= 45 && best) {
        classification = "miss";
        coachNote =
          best.mateIn && best.mateIn > 0
            ? `Missed mate in ${best.mateIn}! ${best.san} finished the game immediately.`
            : `Missed win — ${best.san} seized a decisive advantage here.`;
      } else {
        classification = "blunder";
        coachNote = allowedMate
          ? `Blunder! ${m.san} allows a forced mate in ${afterEval.mateSide}. ${best ? `Play ${best.san} instead.` : ""}`
          : best
            ? `Blunder — ${m.san} drops major advantage. ${best.san} kept you in the fight.`
            : "Blunder — drops material or exposes your king.";
      }
    }

    moves.push({
      ply,
      moveNumber: moveNumber(m.before),
      color: m.color,
      san: m.san,
      from: m.from,
      to: m.to,
      fenBefore: m.before,
      fenAfter: m.after,
      evalBeforePawns: Number((evalBeforeCp / 100).toFixed(1)),
      evalAfterPawns: Number((evalAfterCp / 100).toFixed(1)),
      winProbLoss: Number(winProbLoss.toFixed(1)),
      classification,
      bestMoveFrom: best?.from ?? null,
      bestMoveTo: best?.to ?? null,
      bestMoveSan: best?.san ?? null,
      bestLineSan: best?.pvSan,
      alternativeSan:
        best &&
        second &&
        second.san !== m.san &&
        isCloseAlternative(best, second)
          ? second.san
          : undefined,
      coachNote,
    });
  }

  return buildFullReview(moves, player);
}
