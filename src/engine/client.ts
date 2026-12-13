"use client";
import { Chess } from "chess.js";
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
  | { type: "stockfish-bot"; fen: string; bot: BotProfile }
  | { type: "hint"; fen: string };

export function engineForJob(job: ClientJob): "Maia 3" | "Stockfish 19" {
  return job.type === "bot" && job.bot.elo <= 1950 ? "Maia 3" : "Stockfish 19";
}

function reviewIsMovePrefix(review: FullGameReview, pgn: string) {
  try {
    const game = new Chess();
    game.loadPgn(pgn);
    const history = game.history({ verbose: true });
    return (
      review.moves.length <= history.length &&
      review.moves.every(
        (move, index) =>
          move.fenBefore === history[index].before &&
          move.san === history[index].san,
      )
    );
  } catch {
    return false;
  }
}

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
      if (job.type === "bot" || job.type === "stockfish-bot") {
        let res = null;
        if (engineForJob(job) === "Maia 3") {
          try {
            res = await maiaPickBotMove(
              job.fen,
              job.bot,
              job.type === "bot" ? (job.priorFens ?? []) : [],
            );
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
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (pgn === null || saved) {
      setProgress(null);
      return;
    }

    let cancelled = false;
    setProgress({ done: 0, total: 0 });

    void stockfishAnalyzePgn(
      pgn,
      prevMoves.current,
      player,
      () => cancelled,
      (done, total) => {
        if (!cancelled) setProgress({ done, total });
      },
    )
      .then((result) => {
        if (cancelled || !result) return;
        prevMoves.current = result.moves;
        setLast({ pgn, player, review: result });
        setProgress(null);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setProgress(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pgn, player, saved]);

  return {
    review:
      saved ??
      (pgn &&
      last?.player === player &&
      (last.pgn === pgn || reviewIsMovePrefix(last.review, pgn))
        ? last.review
        : null),
    progress,
    failed,
  };
}
