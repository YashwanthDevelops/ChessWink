"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  const s = useDesignStore();
  const [idx, setIdx] = useState(0);
  const drill = ENDGAME_DRILLS[idx];

  const [fen, setFen] = useState(drill.fen);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null,
  );
  const [movesCount, setMovesCount] = useState(0);
  const [hint, setHint] = useState<BoardArrow | null>(null);
  const [askingHint, setAskingHint] = useState(false);
  const [status, setStatus] = useState<"playing" | "won" | "draw" | "lost">(
    "playing",
  );
  const [attempt, setAttempt] = useState(0);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();

  const loadDrill = useCallback((nextIdx: number) => {
    const next = ENDGAME_DRILLS[nextIdx];
    setIdx(nextIdx);
    setFen(next.fen);
    setLastMove(null);
    setMovesCount(0);
    setHint(null);
    setAskingHint(false);
    setStatus("playing");
    setAttempt((a) => a + 1);
  }, []);

  const applyMove = useCallback(
    (from: Square, to: Square, promotion?: "q" | "r" | "b" | "n") => {
      const c = new Chess(fen);
      let applied = null;
      try {
        applied = c.move({ from, to, promotion: promotion ?? "q" });
      } catch {
        return;
      }
      if (!applied) return;

      setFen(c.fen());
      setLastMove({ from: applied.from, to: applied.to });
      setHint(null);
      if (applied.color === "w") setMovesCount((n) => n + 1);

      if (c.isCheckmate()) {
        if (applied.color === "w") {
          setStatus("won");
          s.completeEndgame(drill.id);
          soundEngine.play("victory");
        } else {
          setStatus("lost");
          soundEngine.play("blunder");
        }
      } else if (c.isDraw() || c.isStalemate() || c.isInsufficientMaterial()) {
        setStatus("draw");
        soundEngine.play("blunder");
      } else {
        soundEngine.play(
          c.inCheck() ? "check" : applied.captured ? "capture" : "move",
        );
      }
    },
    [fen, drill.id, s],
  );

  // Stockfish 19 defends Black live!
  useEffect(() => {
    if (status !== "playing" || turn !== "b") return;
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
        { type: "bot", fen, bot: defender },
        (m) => {
          if (m) applyMove(m.from, m.to, m.promotion);
        },
        () => {},
      );
    }, 360);
    return () => {
      window.clearTimeout(timer);
      cancel?.();
    };
  }, [status, turn, fen, drill.defenderElo, applyMove]);

  function requestHint() {
    if (askingHint || status !== "playing" || turn !== "w") return;
    setAskingHint(true);
    engineJob<BoardArrow>(
      { type: "hint", fen },
      (mv) => {
        setAskingHint(false);
        if (mv) setHint(mv);
      },
      () => setAskingHint(false),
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
          showLegalDots={s.showLegalDots}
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
            {status === "won"
              ? `Checkmate in ${movesCount} moves! Clean endgame technique.`
              : status === "draw"
                ? "Watch out for stalemate! Reset and try keeping the king one escape square until checkmate."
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
                {askingHint ? "Thinking…" : "Hint"}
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
          </div>
        </section>

        <section className="panel training">
          <div className="line">
            <h3>Endgame curriculum</h3>
            <span className="streak">
              <Trophy weight="fill" />
              {s.completedEndgames?.length ?? 0} / {ENDGAME_DRILLS.length}
            </span>
          </div>
          <div className="opponents" style={{ padding: 0, border: 0 }}>
            {ENDGAME_DRILLS.map((item, i) => {
              const completed = s.completedEndgames?.includes(item.id);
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
