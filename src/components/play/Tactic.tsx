"use client";
import { Chess, type Square } from "chess.js";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Lightbulb,
  ArrowCounterClockwise,
  Fire,
  Heart,
  Lightning,
  Trophy,
} from "@phosphor-icons/react";
import { TempoBoard } from "@/components/chess/TempoBoard";
import {
  PUZZLE_THEMES,
  TACTICAL_PUZZLES,
  type TacticalPuzzle,
} from "@/lib/puzzles";
import { DYNAMIC_PUZZLE_POOL, pickAdaptivePuzzle } from "@/lib/puzzleEngine";
import { ENDGAME_DRILLS } from "@/lib/endgameDrills";
import { stockfishPickBotMove } from "@/engine/stockfishBridge";
import { BOT_ROSTER } from "@/lib/tokens";
import { useDesignStore } from "@/store/useDesignStore";
import { soundEngine } from "@/lib/sound";
import { dailyIndex } from "@/lib/game";

type PuzzleMode = "rated" | "rush" | "endgame";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function Tactic({ home = false }: { home?: boolean }) {
  const s = useDesignStore();
  const [mode, setMode] = useState<PuzzleMode>("rated");
  const [theme, setTheme] = useState<string>("All");
  const seenRef = useRef<Set<string>>(new Set());

  const [puzzle, setPuzzle] = useState<TacticalPuzzle>(() => {
    if (home) return TACTICAL_PUZZLES[dailyIndex(s.day)];
    return pickAdaptivePuzzle({
      targetRating: s.puzzleRating || 900,
      theme: "All",
      excludeIds: seenRef.current,
    });
  });

  const [fen, setFen] = useState(puzzle.fen);
  const [step, advance] = useState(0);
  const [message, setMessage] = useState("");
  const [hint, setHint] = useState(false);
  const [hadMiss, setHadMiss] = useState(false);
  const [streak, setStreak] = useState(0);
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const [attempt, reset] = useState(0);

  // Puzzle Rush state (3 minutes, 3 lives, escalating difficulty)
  const [rushActive, setRushActive] = useState(false);
  const [rushScore, setRushScore] = useState(0);
  const [rushLives, setRushLives] = useState(3);
  const [rushSec, setRushSec] = useState(180);
  const [rushOver, setRushOver] = useState(false);

  // Endgame Drill state (live Stockfish sparring)
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillFen, setDrillFen] = useState<string>(ENDGAME_DRILLS[0].fen);
  const [drillLast, setDrillLast] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  const [drillThinking, setDrillThinking] = useState(false);
  const [drillStatus, setDrillStatus] = useState("");
  const drill = ENDGAME_DRILLS[drillIdx];

  function loadDrill(idx: number) {
    setDrillIdx(idx);
    setDrillFen(ENDGAME_DRILLS[idx].fen);
    setDrillLast(null);
    setDrillThinking(false);
    setDrillStatus("");
    reset((v) => v + 1);
  }

  async function moveDrill(from: Square, to: Square, promotion?: string) {
    if (drillThinking) return;
    const c = new Chess(drillFen);
    let m = null;
    try {
      m = c.move({ from, to, promotion: promotion ?? "q" });
    } catch {
      return;
    }
    if (!m) return;
    setDrillFen(c.fen());
    setDrillLast({ from: m.from, to: m.to });
    if (c.isCheckmate()) {
      setDrillStatus("Checkmate! Drill mastered.");
      s.solve(drill.id);
      soundEngine.play("victory");
      return;
    }
    if (c.isStalemate() || c.isDraw()) {
      setDrillStatus("Stalemate / Draw — try again without trapping the king!");
      soundEngine.play("blunder");
      return;
    }
    soundEngine.play(c.inCheck() ? "check" : m.captured ? "capture" : "move");
    setDrillThinking(true);
    try {
      const reply = await stockfishPickBotMove(c.fen(), BOT_ROSTER[5]);
      if (reply) {
        const applied = c.move(reply);
        if (applied) {
          setDrillFen(c.fen());
          setDrillLast({ from: applied.from, to: applied.to });
          soundEngine.play(applied.captured ? "capture" : "move");
        }
      }
    } finally {
      setDrillThinking(false);
    }
  }

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Puzzle Rush countdown clock
  useEffect(() => {
    if (mode !== "rush" || !rushActive || rushOver) return;
    const id = window.setInterval(() => {
      setRushSec((prev) => {
        if (prev <= 1) {
          setRushOver(true);
          setRushActive(false);
          s.recordRushScore(rushScore);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, rushActive, rushOver, rushScore, s]);

  const sideToMove = (puzzle.fen.split(" ")[1] === "b" ? "b" : "w") as
    "w" | "b";
  const done = step === puzzle.solution.length;

  function loadPuzzle(next: TacticalPuzzle) {
    clearTimeout(timer.current);
    seenRef.current.add(next.id);
    if (seenRef.current.size > DYNAMIC_PUZZLE_POOL.length - 4) {
      seenRef.current.clear();
      seenRef.current.add(next.id);
    }
    setPuzzle(next);
    setFen(next.fen);
    advance(0);
    setHint(false);
    setHadMiss(false);
    setRatingDelta(null);
    setMessage("");
    reset((v) => v + 1);
  }

  function loadNext(overrideTheme?: string, overrideTarget?: number) {
    if (home) {
      const cur = TACTICAL_PUZZLES.findIndex((p) => p.id === puzzle.id);
      const next = TACTICAL_PUZZLES[(cur + 1) % TACTICAL_PUZZLES.length];
      loadPuzzle(next);
      return;
    }
    const next = pickAdaptivePuzzle({
      targetRating: overrideTarget ?? (s.puzzleRating || 900),
      theme: overrideTheme ?? theme,
      excludeIds: seenRef.current,
    });
    loadPuzzle(next);
  }

  function startRush() {
    seenRef.current.clear();
    setMode("rush");
    setRushScore(0);
    setRushLives(3);
    setRushSec(180);
    setRushOver(false);
    setRushActive(true);
    loadNext("All", 600);
  }

  function switchMode(nextMode: PuzzleMode) {
    if (nextMode === "rush") {
      startRush();
      return;
    }
    if (nextMode === "endgame") {
      setMode("endgame");
      setRushActive(false);
      setRushOver(false);
      loadDrill(drillIdx);
      return;
    }
    setMode("rated");
    setRushActive(false);
    setRushOver(false);
    loadNext(theme);
  }

  function selectTheme(nextTheme: string) {
    setTheme(nextTheme);
    loadNext(nextTheme);
  }

  function move(from: Square, to: Square, promotion?: string) {
    if (mode === "rush" && rushOver) return;
    const expected = puzzle.solution[step];
    if (!expected || step % 2) return;
    const c = new Chess(fen);
    const m = c.move({ from, to, promotion: promotion ?? "q" });
    const mate = puzzle.theme.startsWith("Mate") && c.isCheckmate();

    if (!mate && (expected.from !== from || expected.to !== to)) {
      soundEngine.play("blunder");
      setStreak(0);
      if (mode === "rush" && rushActive) {
        const nextLives = rushLives - 1;
        setRushLives(nextLives);
        if (nextLives <= 0) {
          setRushOver(true);
          setRushActive(false);
          s.recordRushScore(rushScore);
          setMessage(`Rush complete! Final score: ${rushScore}.`);
        } else {
          setMessage(
            `Strike! ${nextLives} ${nextLives === 1 ? "life" : "lives"} left — try again.`,
          );
        }
        return;
      }
      if (!hadMiss && !home) {
        const delta = s.recordPuzzleResult(puzzle.rating, false);
        setRatingDelta(delta);
      }
      setHadMiss(true);
      setMessage("Not quite. " + puzzle.hintText);
      return;
    }

    setHint(false);
    setMessage("");
    setFen(c.fen());
    if (mate || step === puzzle.solution.length - 1) {
      advance(puzzle.solution.length);
      s.solve(puzzle.id);
      soundEngine.play("brilliant");

      if (mode === "rush" && rushActive) {
        const nextScore = rushScore + 1;
        setRushScore(nextScore);
        s.recordRushScore(nextScore);
        // Auto-advance immediately to escalating rating in Puzzle Rush!
        timer.current = window.setTimeout(() => {
          loadNext("All", Math.min(1550, 600 + nextScore * 55));
        }, 520);
        return;
      }

      if (!hadMiss) {
        setStreak((prev) => prev + 1);
        if (!home) {
          const delta = s.recordPuzzleResult(puzzle.rating, true);
          setRatingDelta(delta);
        }
      }
      return;
    }

    soundEngine.play(m.captured ? "capture" : "move");
    advance(step + 1);
    timer.current = window.setTimeout(() => {
      const reply = c.move(puzzle.solution[step + 1]);
      setFen(c.fen());
      advance(step + 2);
      soundEngine.play(reply.captured ? "capture" : "move");
    }, 420);
  }

  const last = puzzle.solution[step - 1];
  const activeTurnLabel =
    step % 2 === 0
      ? sideToMove === "w"
        ? "White to move"
        : "Black to move"
      : sideToMove === "w"
        ? "Black replying…"
        : "White replying…";

  return (
    <div className="tactic-stage">
      <div className="board-frame">
        {mode === "endgame" && !home ? (
          <TempoBoard
            key={`drill-${attempt}`}
            fen={drillFen}
            orientation="w"
            allowedColor="w"
            showLegalDots={s.showLegalDots}
            interactive={!drillThinking && !drillStatus}
            onMove={(f, t, promo) => void moveDrill(f, t, promo)}
            lastMove={drillLast}
          />
        ) : (
          <TempoBoard
            key={attempt}
            fen={fen}
            orientation={sideToMove}
            allowedColor={sideToMove}
            showLegalDots={s.showLegalDots}
            interactive={
              !done && step % 2 === 0 && !(mode === "rush" && rushOver)
            }
            onMove={move}
            lastMove={last}
            arrows={hint && !done ? [{ ...puzzle.solution[step] }] : []}
            moveBadge={
              done && last
                ? { square: last.to, classification: "best", fxKey: attempt }
                : null
            }
          />
        )}
      </div>
      <aside className="lesson">
        {mode === "endgame" && !home ? (
          <section className="lesson-main">
            <div className="eyebrow">
              <i />
              Endgame Drill
              <span>{drill.difficulty}</span>
            </div>
            <h2>{drill.title}</h2>
            <p aria-live="polite">
              {drillStatus ||
                (drillThinking ? "Stockfish is defending…" : drill.goal)}
            </p>
            <p className="muted" style={{ marginTop: -8 }}>
              Tip: {drill.tip}
            </p>
            <div className="puzzle-actions">
              <button className="sub" onClick={() => loadDrill(drillIdx)}>
                <ArrowCounterClockwise />
                Reset
              </button>
              <button
                className="primary"
                onClick={() =>
                  loadDrill((drillIdx + 1) % ENDGAME_DRILLS.length)
                }
              >
                Next drill
                <ArrowRight />
              </button>
            </div>
          </section>
        ) : (
          <section className="lesson-main">
            <div className="eyebrow">
              <i
                style={{
                  background: sideToMove === "w" ? "#fafafa" : "#252630",
                  border: sideToMove === "b" ? "2px solid #9a9cae" : undefined,
                }}
              />
              {done ? "Solved" : `${puzzle.theme} · ${activeTurnLabel}`}
              <span>{puzzle.rating}</span>
            </div>
            <h2>{done ? "Nicely played!" : puzzle.title}</h2>
            <p aria-live="polite">
              {done
                ? puzzle.solvedNote
                : message ||
                  (hint
                    ? puzzle.hintText
                    : step
                      ? "Find the finish."
                      : puzzle.prompt.split(" · ").at(-1))}
            </p>
            {ratingDelta !== null && !home && mode === "rated" && (
              <div
                className={
                  ratingDelta >= 0 ? "rating-delta pos" : "rating-delta neg"
                }
              >
                Puzzle rating {s.puzzleRating} ({ratingDelta >= 0 ? "+" : ""}
                {ratingDelta})
              </div>
            )}
            <div className="puzzle-actions">
              {mode === "rush" && rushOver ? (
                <button className="primary w-full" onClick={startRush}>
                  <Lightning weight="fill" />
                  Play Rush again (Score: {rushScore})
                </button>
              ) : done ? (
                <>
                  <button className="sub" onClick={() => loadPuzzle(puzzle)}>
                    <ArrowCounterClockwise />
                    Retry
                  </button>
                  <button className="primary" onClick={() => loadNext()}>
                    Next puzzle
                    <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="sub"
                    disabled={!!(step % 2) || mode === "rush"}
                    aria-pressed={hint}
                    onClick={() => setHint(!hint)}
                  >
                    <Lightbulb weight={hint ? "fill" : "regular"} />
                    {hint ? "Hide hint" : "Hint"}
                  </button>
                  <button
                    className="quiet"
                    onClick={() => {
                      setStreak(0);
                      loadNext();
                    }}
                  >
                    Skip
                    <ArrowRight />
                  </button>
                </>
              )}
            </div>
          </section>
        )}
        {home ? (
          <Progress />
        ) : (
          <section className="panel training">
            <div className="segments" role="tablist" aria-label="Puzzle mode">
              <button
                type="button"
                aria-pressed={mode === "rated"}
                onClick={() => switchMode("rated")}
              >
                Rated ({s.puzzleRating})
              </button>
              <button
                type="button"
                aria-pressed={mode === "rush"}
                onClick={() => switchMode("rush")}
              >
                <Lightning weight="fill" />
                Rush
              </button>
              <button
                type="button"
                aria-pressed={mode === "endgame"}
                onClick={() => switchMode("endgame")}
              >
                Endgame
              </button>
            </div>

            {mode === "endgame" ? (
              <div className="filters" role="group" aria-label="Endgame drills">
                {ENDGAME_DRILLS.map((d, i) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={drillIdx === i}
                    onClick={() => loadDrill(i)}
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            ) : mode === "rush" ? (
              <div className="rush-hud">
                <div>
                  <small>Score</small>
                  <strong>{rushScore}</strong>
                </div>
                <div>
                  <small>Time</small>
                  <strong>{formatClock(rushSec)}</strong>
                </div>
                <div>
                  <small>Lives</small>
                  <span
                    className="rush-hearts"
                    aria-label={`${rushLives} lives remaining`}
                  >
                    {[0, 1, 2].map((i) => (
                      <Heart
                        key={i}
                        weight="fill"
                        color={i < rushLives ? "#ff5c72" : "#3a3a42"}
                      />
                    ))}
                  </span>
                </div>
                <div>
                  <small>Best</small>
                  <strong>
                    <Trophy weight="fill" color="#f5b841" /> {s.puzzleRushBest}
                  </strong>
                </div>
              </div>
            ) : (
              <>
                <div className="line">
                  <h3>Adaptive training</h3>
                  <span className="streak" title="Clean solve streak">
                    <Fire weight="fill" />
                    {streak} streak
                  </span>
                </div>
                <div className="filters" role="group" aria-label="Puzzle theme">
                  {PUZZLE_THEMES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={theme === t}
                      onClick={() => selectTheme(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <p className="muted">
                  {DYNAMIC_PUZZLE_POOL.length} dynamic White &amp; Black tactics
                  · adapts to your {s.puzzleRating} puzzle rating.
                </p>
              </>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}
export function Progress() {
  const s = useDesignStore();
  return (
    <section className="goals">
      <h3>Your goals</h3>
      {(
        [
          ["Puzzles today", s.puzzlesSolvedToday, 5],
          ["Games this week", s.gamesPlayedThisWeek, 3],
        ] as const
      ).map(([label, n, total]) => (
        <div key={label}>
          <span>{label}</span>
          <b>
            {n} / {total}
          </b>
          <progress max={total} value={Math.min(total, n)} aria-label={label} />
        </div>
      ))}
    </section>
  );
}
