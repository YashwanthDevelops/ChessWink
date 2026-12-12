"use client";
import { useEffect, useRef, useState } from "react";
import type { AnalyzedMove, FullGameReview } from "./reviewEngine";
import type { BotProfile } from "@/lib/tokens";
import {
  stockfishAnalyzePgn,
  stockfishHint,
  stockfishPickBotMove,
} from "./stockfishBridge";
import { maiaPickBotMove } from "./maiaBridge";

export type ClientJob =
  | { type: "review"; pgn: string; player: "w" | "b" }
  | { type: "bot"; fen: string; bot: BotProfile; priorFens?: string[] }
  | { type: "hint"; fen: string };

/**
 * Runs engine tasks via Maia 3 (for human-like bots <= 1950 ELO) and
 * Stockfish 19 WASM (for 2000+ bots, hints, and game review).
 * Never silently degrades to the weak pure-JS fallback — surfaces failures cleanly.
 */
export function engineJob<T>(
  job: ClientJob,
  receive: (result: T) => void,
  fail: () => void,
) {
  let cancelled = false;

  const run = async () => {
    try {
      if (job.type === "bot") {
        let res = null;
        if (job.bot.elo <= 1950) {
          try {
            res = await maiaPickBotMove(job.fen, job.bot, job.priorFens ?? []);
          } catch {
            // If Maia ONNX fails to load on an unsupported device, use Stockfish 19 WASM
            res = await stockfishPickBotMove(job.fen, job.bot);
          }
        } else {
          res = await stockfishPickBotMove(job.fen, job.bot);
        }
        if (!cancelled) receive(res as T);
        return;
      }
      if (job.type === "hint") {
        const res = await stockfishHint(job.fen);
        if (!cancelled) receive(res as T);
        return;
      }
      if (job.type === "review") {
        const res = await stockfishAnalyzePgn(
          job.pgn,
          [],
          job.player,
          () => cancelled,
        );
        if (!cancelled && res) receive(res as T);
        return;
      }
    } catch {
      if (!cancelled) fail();
    }
  };

  void run();
  return () => {
    cancelled = true;
  };
}

export function useReview(
  pgn: string | null,
  player: "w" | "b",
  saved?: FullGameReview,
) {
  const prevMoves = useRef<AnalyzedMove[]>([]);
  const [last, setLast] = useState<{
    pgn: string;
    player: string;
    review: FullGameReview;
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (pgn === null || saved) return;

    let cancelled = false;

    void stockfishAnalyzePgn(pgn, prevMoves.current, player, () => cancelled)
      .then((result) => {
        if (cancelled || !result) return;
        prevMoves.current = result.moves;
        setLast({ pgn, player, review: result });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [pgn, player, saved]);

  return {
    review: saved ?? (pgn && last?.player === player ? last.review : null),
    failed,
  };
}
