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

type BotJob =
  | { type: "bot"; fen: string; bot: BotProfile; priorFens?: string[] }
  | { type: "stockfish-bot"; fen: string; bot: BotProfile };

type ClientJob = BotJob | { type: "hint"; fen: string };

type BotMoveResult = Awaited<ReturnType<typeof stockfishPickBotMove>>;
type HintMoveResult = Awaited<ReturnType<typeof stockfishHint>>;

export function engineForJob(job: ClientJob): "Maia 3" | "Stockfish 19" {
  return job.type === "bot" && job.bot.elo <= 1950 ? "Maia 3" : "Stockfish 19";
}

function runCancellable<T>(
  task: () => Promise<T>,
  receive: (result: T) => void,
  fail: () => void,
) {
  let cancelled = false;
  void task()
    .then((result) => {
      if (!cancelled) receive(result);
    })
    .catch(() => {
      if (!cancelled) fail();
    });
  return () => {
    cancelled = true;
  };
}

export function requestBotMove(
  job: BotJob,
  receive: (result: BotMoveResult) => void,
  fail: () => void,
) {
  return runCancellable(
    async () => {
      if (engineForJob(job) === "Maia 3") {
        try {
          return await maiaPickBotMove(
            job.fen,
            job.bot,
            job.type === "bot" ? (job.priorFens ?? []) : [],
          );
        } catch {
          return stockfishPickBotMove(job.fen, job.bot);
        }
      }
      return stockfishPickBotMove(job.fen, job.bot);
    },
    receive,
    fail,
  );
}

export function requestHint(
  fen: string,
  receive: (result: HintMoveResult) => void,
  fail: () => void,
) {
  return runCancellable(() => stockfishHint(fen), receive, fail);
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

  let matchesPrefix = false;
  if (pgn && last?.player === player && last.pgn !== pgn) {
    try {
      const game = new Chess();
      game.loadPgn(pgn);
      const history = game.history({ verbose: true });
      matchesPrefix =
        last.review.moves.length <= history.length &&
        last.review.moves.every(
          (move, index) =>
            move.fenBefore === history[index].before &&
            move.san === history[index].san,
        );
    } catch {
      matchesPrefix = false;
    }
  }

  return {
    review:
      saved ??
      (pgn && last?.player === player && (last.pgn === pgn || matchesPrefix)
        ? last.review
        : null),
    progress,
    failed,
  };
}
