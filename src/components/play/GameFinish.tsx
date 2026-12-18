"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import {
  Crown,
  Handshake,
  MagnifyingGlass,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import type { SavedGameRecord } from "@/store/useDesignStore";
import styles from "./GameFinish.module.css";

// Rewind the display only. The recorded position and the clocks stay final.
export function useMateReplay(game: SavedGameRecord | null) {
  const [replay, setReplay] = useState<{ id: string; fen: string } | null>(
    null,
  );
  useEffect(() => {
    if (!replay) return;
    const id = window.setTimeout(() => setReplay(null), 650);
    return () => clearTimeout(id);
  }, [replay]);
  const before = replay?.id === game?.id ? replay?.fen : undefined;
  function replayMate() {
    if (!game?.pgn || game.termination.toLowerCase() !== "checkmate") return;
    try {
      const board = new Chess();
      board.loadPgn(game.pgn);
      if (board.undo()) setReplay({ id: game.id, fen: board.fen() });
    } catch {
      // ignore malformed PGN
    }
  }
  return { before, replayMate };
}

export function GameFinish({
  game,
  san,
  onReview,
  replay,
  children,
}: {
  game: SavedGameRecord;
  san?: string;
  onReview: () => void;
  replay: ReturnType<typeof useMateReplay>;
  children: ReactNode;
}) {
  const reduced = useEffectiveReducedMotion();
  const [ready, setReady] = useState(false);
  const mate = game.termination.toLowerCase() === "checkmate";
  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(() => setReady(true), mate ? 850 : 350);
    return () => window.clearTimeout(timer);
  }, [mate, reduced]);
  const draw = game.result === "draw";
  const whiteWon = (game.result === "win") === (game.playerColor === "w");
  return (
    <aside className={`match-panel ${styles.finish}`} aria-live="polite">
      {(ready || reduced) && (
        <div className={reduced ? undefined : styles.reveal}>
          <div className={styles.result}>
            <span className={styles.icon}>
              {draw ? (
                <Handshake size={26} />
              ) : (
                <Crown size={26} weight="fill" />
              )}
            </span>
            <div>
              <h2>
                {draw
                  ? "Draw"
                  : game.result === "win"
                    ? "You won"
                    : game.opponentName === "Guest"
                      ? whiteWon
                        ? "White won"
                        : "Black won"
                      : game.opponentName + " won"}
              </h2>
              {(!draw || game.termination !== "Draw") && (
                <p>
                  {game.termination}
                  {mate && san && <b> · {san}</b>}
                </p>
              )}
            </div>
            <strong>{draw ? "½–½" : whiteWon ? "1–0" : "0–1"}</strong>
          </div>
          {mate && san && (
            <button
              type="button"
              className={styles.replay}
              disabled={!!replay.before}
              onClick={replay.replayMate}
            >
              <ArrowCounterClockwise weight="bold" size={19} /> Replay mate
              <span>{san}</span>
            </button>
          )}
          <div className={styles.actions}>
            {game.pgn.trim() && (
              <button type="button" className="primary" onClick={onReview}>
                <MagnifyingGlass /> Review
              </button>
            )}
            {children}
          </div>
        </div>
      )}
    </aside>
  );
}
