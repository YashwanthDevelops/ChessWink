"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import {
  ArrowCounterClockwise,
  ArrowRight,
  CheckCircle,
  Lightbulb,
  Trophy,
} from "@phosphor-icons/react";
import { TempoBoard, type BoardArrow } from "@/components/chess/TempoBoard";
import { ENDGAME_DRILLS } from "@/lib/endgames";
import { BOT_ROSTER } from "@/lib/tokens";
import { engineJob } from "@/engine/client";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";

export function EndgameDrills() {
  const showLegalDots = useDesignStore((state) => state.showLegalDots);
  const completedEndgames = useDesignStore((state) => state.completedEndgames);
  const completeEndgame = useDesignStore((state) => state.completeEndgame);
  const [idx, setIdx] = useState(0);
  const drill = ENDGAME_DRILLS[idx];

  const [fen, setFen] = useState(drill.fen);
  const [historyUci, setHistoryUci] = useState<
    { from: Square; to: Square; promotion?: "q" | "r" | "b" | "n" }[]
  >([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null,
  );
  const [movesCount, setMovesCount] = useState(0);
  const [hint, setHint] = useState<BoardArrow | null>(null);
  const [askingHint, setAskingHint] = useState(false);
  const [status, setStatus] = useState<"playing" | "won" | "draw" | "lost">(
    "playing",
  );
  const [drawReason, setDrawReason] = useState<string>("");
  const [engineFailure, setEngineFailure] = useState<"hint" | "defender" | null>(null);
  const [defenderRetry, setDefenderRetry] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const hintCancel = useRef<(() => void) | null>(null);
  const hintRequest = useRef(0);

  useEffect(
    () => () => {
      hintCancel.current?.();
    },
  []);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();

  const loadDrill = useCallback((nextIdx: number) => {
    hintRequest.current += 1;
    hintCancel.current?.();
    hintCancel.current = null;
    const next = ENDGAME_DRILLS[nextIdx];
    setIdx(nextIdx);
    setFen(next.fen);
    setHistoryUci([]);
    setLastMove(null);
    setMovesCount(0);
    setHint(null);
    setAskingHint(false);
    setEngineFailure(null);
    setStatus("playing");
    setDrawReason("");
    setAttempt((a) => a + 1);
  }, []);

  const applyMove = useCallback(
    (from: Square, to: Square, promotion?: "q" | "r" | "b" | "n") => {
      const c = new Chess(drill.fen);
      for (const prev of historyUci) {
        try {
          c.move(prev);
        } catch {
          break;
        }
      }
      let applied = null;
      try {
        applied = c.move({ from, to, promotion: promotion ?? "q" });
      } catch {
        return;
      }
      if (!applied) return;

      hintRequest.current += 1;
      hintCancel.current?.();
      hintCancel.current = null;
      setAskingHint(false);
      setEngineFailure(null);

      setHistoryUci((prev) => [
        ...prev,
        { from: applied.from, to: applied.to, promotion: promotion ?? "q" },
      ]);
      setFen(c.fen());
      setLastMove({ from: applied.from, to: applied.to });
      setHint(null);
      if (applied.color === "w") setMovesCount((n) => n + 1);

      if (c.isCheckmate()) {
        if (applied.color === "w") {
          setStatus("won");
          completeEndgame(drill.id);
          soundEngine.play("victory");
        } else {
          setStatus("lost");
          soundEngine.play("blunder");
        }
      } else if (
        c.isDraw() ||
        c.isStalemate() ||
        c.isThreefoldRepetition() ||
        c.isInsufficientMaterial()
      ) {
        setStatus("draw");
        setDrawReason(
          c.isStalemate()
            ? "Watch out for stalemate! Reset and keep the enemy king one escape square until checkmate."
            : c.isThreefoldRepetition()
              ? "Draw by threefold repetition. Reset and try making steady progress."
              : c.isInsufficientMaterial()
                ? "Draw by insufficient mating material. Reset and protect your winning piece."
                : "Draw by the fifty-move rule. Reset and push for checkmate sooner.",
        );
        soundEngine.play("blunder");
      } else {
        soundEngine.play(
          c.inCheck() ? "check" : applied.captured ? "capture" : "move",
        );
      }
    },
    [drill.fen, drill.id, historyUci, completeEndgame],
  );

  // Stockfish 19 defends Black live!
  useEffect(() => {
    if (
      status !== "playing" ||
      turn !== "b" ||
      engineFailure === "defender"
    )
      return;
    const defender = {
      ...BOT_ROSTER[BOT_ROSTER.length - 1],
      elo: drill.defenderElo,
    };
    let cancel: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      cancel = engineJob<{
        from: Square;
        to: Square;
        promotion?: "q" | "r" | "b" | "n";
      }>(
        { type: "stockfish-bot", fen, bot: defender },
        (m) => {
          if (m) applyMove(m.from, m.to, m.promotion);
          else setEngineFailure("defender");
        },
        () => setEngineFailure("defender"),
      );
    }, 360);
    return () => {
      window.clearTimeout(timer);
      cancel?.();
    };
  }, [status, turn, fen, drill.defenderElo, applyMove, engineFailure, defenderRetry]);

  function requestHint() {
    if (askingHint || status !== "playing" || turn !== "w") return;
    const requestId = ++hintRequest.current;
    const requestedFen = fen;
    hintCancel.current?.();
    setEngineFailure(null);
    setAskingHint(true);
    hintCancel.current = engineJob<BoardArrow>(
      { type: "hint", fen },
      (mv) => {
        if (requestId !== hintRequest.current || requestedFen !== fen) return;
        hintCancel.current = null;
        setAskingHint(false);
        if (mv) setHint(mv);
        else setEngineFailure("hint");
      },
      () => {
        if (requestId !== hintRequest.current) return;
        hintCancel.current = null;
        setAskingHint(false);
        setEngineFailure("hint");
      },
    );
  }

  return (
    <div className="tactic-stage">
      <div className="board-frame">
        <TempoBoard
          key={attempt}
          fen={fen}
          orientation="w"
          allowedColor="w"
          interactive={status === "playing" && turn === "w"}
          showLegalDots={showLegalDots}
          lastMove={lastMove}
          arrows={hint ? [hint] : []}
          hintSquares={hint}
          onMove={applyMove}
        />
      </div>
      <aside className="lesson">
        <section className="lesson-main">
          <div className="eyebrow">
            <i />
            {status === "won"
              ? "Drill Mastered"
              : status === "draw"
                ? "Stalemate / Draw"
                : `${drill.difficulty} · Move ${movesCount}`}
            <span>Stockfish {drill.defenderElo}</span>
          </div>
          <h2>{drill.title}</h2>
          <p aria-live="polite">
            {engineFailure
              ? engineFailure === "defender"
                ? "Stockfish could not make a move. Your position is safe; retry the defender."
                : "Stockfish could not calculate a hint. Your position is unchanged; try again."
              : status === "won"
              ? `Checkmate in ${movesCount} moves! Clean endgame technique.`
              : status === "draw"
                ? drawReason ||
                  "Watch out for stalemate! Reset and try keeping the king one escape square until checkmate."
                : status === "lost"
                  ? "Stockfish turned the tables — reset and try again."
                  : drill.tip}
          </p>
          <div className="puzzle-actions">
            <button
              type="button"
              className="sub"
              onClick={() => loadDrill(idx)}
            >
              <ArrowCounterClockwise />
              Reset
            </button>
            {status === "playing" ? (
              <button
                type="button"
                className="sub"
                disabled={askingHint || turn !== "w"}
                onClick={requestHint}
              >
                <Lightbulb weight={hint ? "fill" : "regular"} />
                {askingHint
                  ? "Thinking…"
                  : engineFailure === "hint"
                    ? "Retry hint"
                    : "Hint"}
              </button>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => loadDrill((idx + 1) % ENDGAME_DRILLS.length)}
              >
                Next drill
                <ArrowRight />
              </button>
            )}
            {engineFailure === "defender" && (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setEngineFailure(null);
                  setDefenderRetry((attempt) => attempt + 1);
                }}
              >
                Retry Stockfish
              </button>
            )}
          </div>
        </section>

        <section className="panel training">
          <div className="line">
            <h3>Endgame curriculum</h3>
            <span className="streak">
              <Trophy weight="fill" />
              {completedEndgames?.length ?? 0} / {ENDGAME_DRILLS.length}
            </span>
          </div>
          <div className="opponents" style={{ padding: 0, border: 0 }}>
            {ENDGAME_DRILLS.map((item, i) => {
              const completed = completedEndgames?.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={idx === i}
                  onClick={() => loadDrill(i)}
                >
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.difficulty}</small>
                  </span>
                  {completed && <CheckCircle weight="fill" color="#23d77b" />}
                </button>
              );
            })}
          </div>
        </section>
      </aside>
    </div>
  );
}
