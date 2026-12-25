"use client";
import { Chess, type Square } from "chess.js";
import type { BotProfile } from "@/lib/tokens";
import { isSquare, toPromotion, type PromotionPiece } from "@/lib/game";
import { pickBookMove } from "./openingBook";
import { updateEngineStatus } from "./engineStatus";

type MaiaInstance = import("maia3-js/web").Maia3;

let maiaPromise: Promise<MaiaInstance> | null = null;
let maiaFailedAt = 0;
let predictQueue: Promise<unknown> = Promise.resolve();
const MAIA_RETRY_COOLDOWN_MS = 15_000;
const MAIA_LOAD_TIMEOUT_MS = 25_000;
const MAIA_PREDICT_TIMEOUT_MS = 12_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (val) => {
        clearTimeout(id);
        resolve(val);
      },
      (err) => {
        clearTimeout(id);
        reject(err);
      },
    );
  });
}

async function getMaia(): Promise<MaiaInstance> {
  if (maiaFailedAt && Date.now() - maiaFailedAt < MAIA_RETRY_COOLDOWN_MS) {
    throw new Error("Maia 3 unavailable");
  }
  if (maiaPromise) return maiaPromise;

  maiaPromise = (async () => {
    updateEngineStatus({
      maia: "loading",
      maiaProgress: 5,
      maiaLabel: "Loading Maia 3…",
    });
    try {
      const { Maia3 } = await import("maia3-js/web");
      const canThread =
        typeof crossOriginIsolated !== "undefined" &&
        crossOriginIsolated &&
        typeof SharedArrayBuffer !== "undefined";
      const threads = canThread
        ? Math.min(4, Math.max(1, navigator.hardwareConcurrency || 2))
        : 1;
      const instance = new Maia3({
        variant: "5m",
        url: "/maia/maia3_5m.onnx",
        wasmPaths: "/ort/",
        executionProviders: ["wasm"],
        numThreads: threads,
        proxy: !canThread,
        onProgress: (loaded: number, total: number) => {
          const pct =
            total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 50;
          updateEngineStatus({
            maia: "loading",
            maiaProgress: pct,
            maiaLabel: `Loading Maia 3 (${pct}%)…`,
          });
        },
      });
      await withTimeout(instance.load(), MAIA_LOAD_TIMEOUT_MS, "Maia 3 load");
      maiaFailedAt = 0;
      updateEngineStatus({
        maia: "ready",
        maiaProgress: 100,
        maiaLabel: "Maia 3 · Human Neural Net",
      });
      return instance;
    } catch (err) {
      maiaFailedAt = Date.now();
      maiaPromise = null;
      const msg = err instanceof Error ? err.message : "Failed to load Maia 3";
      updateEngineStatus({
        maia: "error",
        maiaLabel: "Maia 3 unavailable",
        lastError: msg,
      });
      throw err;
    }
  })();

  return maiaPromise;
}

export function preloadMaia() {
  if (
    typeof window === "undefined" ||
    maiaPromise ||
    (maiaFailedAt && Date.now() - maiaFailedAt < MAIA_RETRY_COOLDOWN_MS)
  )
    return;
  void getMaia().catch(() => {});
}

function parseUci(
  chess: Chess,
  uci: string,
): {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  san: string;
} | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  if (!isSquare(from) || !isSquare(to)) return null;
  const promotion = uci.length >= 5 ? toPromotion(uci[4]) : undefined;
  const probe = new Chess(chess.fen());
  try {
    const m = probe.move({ from, to, promotion });
    if (!m) return null;
    return { from: m.from, to: m.to, promotion, san: m.san };
  } catch {
    return null;
  }
}

export function computeHumanThinkMs(
  fen: string,
  bot: Pick<BotProfile, "elo">,
): number {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length <= 1) return 260;

  const fullMove = Number.parseInt(fen.split(" ")[5] ?? "1", 10) || 1;
  if (fullMove <= 4) {
    return 360 + Math.floor(Math.random() * 280);
  }

  const captures = moves.filter((m) => Boolean(m.captured)).length;
  const checks = moves.filter((m) => m.san.includes("+")).length;
  const sharp = chess.inCheck() || captures >= 4 || checks >= 3;

  const base = bot.elo >= 1650 ? 780 : bot.elo >= 900 ? 640 : 520;
  const complexity = sharp ? 460 : 180;
  return base + Math.floor(Math.random() * complexity);
}

export async function maiaPickBotMove(
  fen: string,
  bot: BotProfile,
  priorFens: string[] = [],
): Promise<{
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
} | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;
  if (legal.length === 1) {
    return {
      from: legal[0].from,
      to: legal[0].to,
      promotion: toPromotion(legal[0].promotion),
    };
  }

  const book = pickBookMove(fen, bot);
  if (book) {
    return { from: book.from, to: book.to, promotion: book.promotion };
  }

  const maia = await getMaia();
  const targetElo = Math.max(600, Math.min(2400, bot.elo));
  const temperature =
    bot.elo <= 450
      ? 1.15
      : bot.elo <= 750
        ? 0.9
        : bot.elo <= 1150
          ? 0.72
          : bot.elo <= 1650
            ? 0.55
            : 0.35;

  const runPredict = () =>
    withTimeout(
      maia.predict({
        fen,
        priorFens: priorFens.slice(-8),
        selfElo: targetElo,
        oppoElo: targetElo,
        temperature,
        topP: 0.92,
        topK: 0,
      }),
      MAIA_PREDICT_TIMEOUT_MS,
      "Maia 3 inference",
    );
  const next = predictQueue.then(runPredict, runPredict);
  predictQueue = next.catch(() => {});
  const result = await next;

  const ranked = [...result.moves.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  if (
    bot.elo <= 650 &&
    ranked.length > 3 &&
    Math.random() < bot.blunderRate * 0.75
  ) {
    const start = Math.min(2, ranked.length - 1);
    const end = Math.min(ranked.length, bot.elo <= 300 ? 10 : 6);
    const idx = start + Math.floor(Math.random() * Math.max(1, end - start));
    const parsed = parseUci(chess, ranked[idx][0]);
    if (parsed) {
      return {
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      };
    }
  }

  const chosen = parseUci(chess, result.bestMove);
  if (chosen) {
    return {
      from: chosen.from,
      to: chosen.to,
      promotion: chosen.promotion,
    };
  }

  for (const [uci] of ranked) {
    const parsed = parseUci(chess, uci);
    if (parsed) {
      return {
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      };
    }
  }

  return {
    from: legal[0].from,
    to: legal[0].to,
    promotion: toPromotion(legal[0].promotion),
  };
}
