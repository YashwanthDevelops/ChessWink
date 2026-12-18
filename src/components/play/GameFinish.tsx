"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "motion/react";
import {
  Crown,
  Flag,
  Handshake,
  MagnifyingGlass,
  ArrowCounterClockwise,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { BotAvatar } from "@/components/chess/BotAvatar";
import type { BotProfile } from "@/lib/tokens";
import { useDesignStore, type SavedGameRecord } from "@/store/useDesignStore";
import styles from "./GameFinish.module.css";

export interface FinishPlayerInfo {
  name: string;
  bot?: BotProfile;
}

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

function formatTerminationSubtitle(termination: string): string {
  const t = termination.trim();
  const lower = t.toLowerCase();
  if (lower === "checkmate") return "by checkmate";
  if (lower.includes("resign")) return "by resignation";
  if (lower.includes("time")) return "on time";
  if (lower === "draw by agreement") return "by agreement";
  if (lower === "stalemate") return "by stalemate";
  if (lower.includes("repetition")) return "by repetition";
  if (lower.includes("insufficient")) return "by insufficient material";
  if (lower.includes("fifty")) return "by 50-move rule";
  return t;
}

export function GameFinish({
  game,
  san,
  onReview,
  replay,
  whitePlayer,
  blackPlayer,
  spectating = false,
  children,
}: {
  game: SavedGameRecord;
  san?: string;
  onReview: () => void;
  replay: ReturnType<typeof useMateReplay>;
  whitePlayer?: FinishPlayerInfo;
  blackPlayer?: FinishPlayerInfo;
  spectating?: boolean;
  children: ReactNode;
}) {
  const reduced = useEffectiveReducedMotion();
  const displayName = useDesignStore((s) => s.displayName);
  const [ready, setReady] = useState(false);
  const [modalOpen, setModalOpen] = useState(true);
  const mate = game.termination.toLowerCase() === "checkmate";
  const resigned = game.termination.toLowerCase().includes("resign");

  useEffect(() => {
    if (reduced) {
      setReady(true);
      return;
    }
    const timer = window.setTimeout(() => setReady(true), mate ? 700 : 280);
    return () => window.clearTimeout(timer);
  }, [mate, reduced]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [modalOpen]);

  const draw = game.result === "draw";
  const whiteWon = !draw && (game.result === "win") === (game.playerColor === "w");
  const blackWon = !draw && !whiteWon;
  const outcome: "win" | "loss" | "draw" = draw
    ? "draw"
    : spectating
      ? "win"
      : game.result === "win"
        ? "win"
        : "loss";

  const selfName = displayName && displayName !== "Guest" ? displayName : "You";
  const oppName =
    game.opponentName && game.opponentName !== "Guest"
      ? game.opponentName
      : game.playerColor === "w"
        ? "Black"
        : "White";

  const whiteInfo: FinishPlayerInfo = whitePlayer ?? {
    name: game.playerColor === "w" ? selfName : oppName,
  };
  const blackInfo: FinishPlayerInfo = blackPlayer ?? {
    name: game.playerColor === "b" ? selfName : oppName,
  };

  const headline = draw
    ? "Draw"
    : spectating
      ? `${whiteWon ? whiteInfo.name : blackInfo.name} Won`
      : game.result === "win"
        ? "You Won!"
        : `${oppName} Won`;

  const scoreText = draw ? "½ – ½" : whiteWon ? "1 – 0" : "0 – 1";
  const subtitle = formatTerminationSubtitle(game.termination);

  const showModal = (ready || reduced) && modalOpen;

  return (
    <>
      {/* Chess.com-style Centered Post-Game Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.12 : 0.2 }}
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={headline}
              className={styles.modal}
              data-outcome={outcome}
              initial={
                reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 18 }
              }
              animate={
                reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
              }
              exit={
                reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }
              }
              transition={
                reduced
                  ? { duration: 0.12 }
                  : { type: "spring", stiffness: 420, damping: 30, mass: 0.8 }
              }
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.header}>
                <button
                  type="button"
                  className={styles.closeBtn}
                  aria-label="Close result modal"
                  onClick={() => setModalOpen(false)}
                >
                  <X size={18} weight="bold" />
                </button>
                <span className={styles.emblem} aria-hidden="true">
                  {draw ? (
                    <Handshake size={28} weight="fill" />
                  ) : outcome === "loss" && resigned ? (
                    <Flag size={26} weight="fill" />
                  ) : (
                    <Crown size={28} weight="fill" />
                  )}
                </span>
                <h2>{headline}</h2>
                <p className={styles.subtitle}>
                  <span>{subtitle}</span>
                  {mate && san && <span className={styles.sanPill}>{san}</span>}
                </p>
              </div>

              <div className={styles.versus}>
                <div className={styles.playerCard}>
                  <div
                    className={styles.avatarBox}
                    data-side="w"
                    data-winner={whiteWon}
                  >
                    {whiteInfo.bot ? (
                      <BotAvatar
                        bg={whiteInfo.bot.avatarBg}
                        eyeColor={whiteInfo.bot.avatarEye}
                        eyeStyle={whiteInfo.bot.eyeStyle}
                        mood={whiteWon ? "happy" : "idle"}
                        size="md"
                      />
                    ) : (
                      <span className={styles.avatarInitial}>
                        {(whiteInfo.name[0] || "W").toUpperCase()}
                      </span>
                    )}
                    {whiteWon && (
                      <span className={styles.winnerCrown} aria-hidden="true">
                        <Crown size={14} weight="fill" />
                      </span>
                    )}
                  </div>
                  <strong className={styles.playerName}>
                    {whiteInfo.name}
                  </strong>
                  <span className={styles.playerMeta}>
                    {whiteInfo.bot ? `White · ${whiteInfo.bot.elo}` : "White"}
                  </span>
                </div>

                <div className={styles.scoreBox}>
                  <strong>{scoreText}</strong>
                  <span>vs</span>
                </div>

                <div className={styles.playerCard}>
                  <div
                    className={styles.avatarBox}
                    data-side="b"
                    data-winner={blackWon}
                  >
                    {blackInfo.bot ? (
                      <BotAvatar
                        bg={blackInfo.bot.avatarBg}
                        eyeColor={blackInfo.bot.avatarEye}
                        eyeStyle={blackInfo.bot.eyeStyle}
                        mood={blackWon ? "happy" : "idle"}
                        size="md"
                      />
                    ) : (
                      <span className={styles.avatarInitial}>
                        {(blackInfo.name[0] || "B").toUpperCase()}
                      </span>
                    )}
                    {blackWon && (
                      <span className={styles.winnerCrown} aria-hidden="true">
                        <Crown size={14} weight="fill" />
                      </span>
                    )}
                  </div>
                  <strong className={styles.playerName}>
                    {blackInfo.name}
                  </strong>
                  <span className={styles.playerMeta}>
                    {blackInfo.bot ? `Black · ${blackInfo.bot.elo}` : "Black"}
                  </span>
                </div>
              </div>

              <div className={styles.modalBody}>
                {game.pgn.trim() && (
                  <button
                    type="button"
                    className={styles.reviewCta}
                    onClick={onReview}
                  >
                    <Sparkle size={18} weight="fill" />
                    Game Review
                  </button>
                )}

                {mate && san && (
                  <button
                    type="button"
                    className={styles.replay}
                    disabled={!!replay.before}
                    onClick={() => {
                      setModalOpen(false);
                      replay.replayMate();
                    }}
                  >
                    <ArrowCounterClockwise weight="bold" size={18} />
                    Replay checkmate
                    <span>{san}</span>
                  </button>
                )}

                <div className={styles.modalActions}>{children}</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Companion side/bottom panel (remains accessible if modal is closed) */}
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
                <h2>{headline}</h2>
                <p>
                  {game.termination}
                  {mate && san && <b> · {san}</b>}
                </p>
              </div>
              <strong>{draw ? "½–½" : whiteWon ? "1–0" : "0–1"}</strong>
            </div>
            {mate && san && (
              <button
                type="button"
                className={styles.replay}
                style={{ marginBottom: 12 }}
                disabled={!!replay.before}
                onClick={replay.replayMate}
              >
                <ArrowCounterClockwise weight="bold" size={18} /> Replay mate
                <span>{san}</span>
              </button>
            )}
            <div className={styles.actions}>
              {game.pgn.trim() && (
                <button type="button" className="primary" onClick={onReview}>
                  <MagnifyingGlass /> Game Review
                </button>
              )}
              {!modalOpen && (
                <button
                  type="button"
                  className="sub"
                  onClick={() => setModalOpen(true)}
                >
                  Show summary
                </button>
              )}
              {children}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
