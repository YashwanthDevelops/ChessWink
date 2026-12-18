"use client";
import { Chess, type Square } from "chess.js";
import { useCallback, useEffect, useRef, useState } from "react";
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
import {
  DYNAMIC_PUZZLE_POOL,
  acceptsPuzzleMove,
  explainVerifiedLine,
  pickAdaptivePuzzle,
} from "@/lib/puzzleEngine";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { soundEngine } from "@/lib/sound";
import { dailyIndex } from "@/lib/game";

type PuzzleMode = "rated" | "rush";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function Tactic({ home = false }: { home?: boolean }) {
  const s = useDesignStore();
  const recordRushScore = useDesignStore((state) => state.recordRushScore);
  const reducedMotion = useEffectiveReducedMotion();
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
  const [solvedNote, setSolvedNote] = useState(puzzle.solvedNote);
  const [playedLine, setPlayedLine] = useState<string[]>([]);
  const [lastPlayed, setLastPlayed] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  const [hint, setHint] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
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
  const [rushStarted, setRushStarted] = useState(false);

  const timer = useRef<number | undefined>(undefined);
  const rushDeadline = useRef<number | null>(null);
  const rushFinalized = useRef(false);
  const rushScoreRef = useRef(0);
  const rushEnabledRef = useRef(false);
  const puzzleCompletedRef = useRef(false);
  const boardFrameRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const finishRush = useCallback(
    (score: number) => {
      if (rushFinalized.current) return;
      rushFinalized.current = true;
      rushEnabledRef.current = false;
      clearTimeout(timer.current);
      timer.current = undefined;
      rushDeadline.current = null;
      recordRushScore(score);
      setRushOver(true);
      setRushActive(false);
      setRushStarted(false);
      setRushSec(0);
      setMessage(`Rush complete! Final score: ${score}.`);
    },
    [recordRushScore],
  );

  // Start the clock once a meaningful portion of the Rush board is visible (never deadlock on short/landscape viewports).
  useEffect(() => {
    if (mode !== "rush" || !rushActive || rushStarted) return;
    const board = boardFrameRef.current;
    if (!board) return;
    const begin = () => {
      if (!rushEnabledRef.current || rushDeadline.current !== null) return;
      rushDeadline.current = performance.now() + 180_000;
      setRushStarted(true);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.25) return;
        begin();
      },
      { threshold: [0.25, 0.5, 1] },
    );
    observer.observe(board);
    return () => observer.disconnect();
  }, [mode, rushActive, rushStarted]);

  // Derive remaining time from a monotonic deadline so delayed ticks cannot extend Rush.
  useEffect(() => {
    if (mode !== "rush" || !rushActive || !rushStarted || rushOver) return;
    const tick = () => {
      const deadline = rushDeadline.current;
      if (deadline === null) return;
      const remaining = Math.max(
        0,
        Math.ceil((deadline - performance.now()) / 1000),
      );
      setRushSec(remaining);
      if (remaining === 0) finishRush(rushScoreRef.current);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [finishRush, mode, rushActive, rushOver, rushStarted]);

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
    puzzleCompletedRef.current = false;
    setFen(next.fen);
    setSolvedNote(next.solvedNote);
    setPlayedLine([]);
    setLastPlayed(null);
    advance(0);
    setHint(false);
    setHintUsed(false);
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
    setRushStarted(false);
    rushDeadline.current = null;
    rushFinalized.current = false;
    rushScoreRef.current = 0;
    rushEnabledRef.current = true;
    setRushActive(true);
    loadNext("All", 600);
    window.requestAnimationFrame(() => {
      boardFrameRef.current?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
      });
    });
  }

  function switchMode(nextMode: PuzzleMode) {
    if (nextMode === mode) return;
    if (nextMode === "rush") {
      startRush();
      return;
    }
    clearTimeout(timer.current);
    timer.current = undefined;
    rushEnabledRef.current = false;
    rushDeadline.current = null;
    setRushStarted(false);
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
    if (puzzleCompletedRef.current || (mode === "rush" && rushOver)) return;
    if (mode === "rush") {
      if (!rushStarted || rushDeadline.current === null) {
        if (!rushEnabledRef.current) return;
        rushDeadline.current = performance.now() + 180_000;
        setRushStarted(true);
      }
      if (performance.now() >= rushDeadline.current) {
        finishRush(rushScoreRef.current);
        return;
      }
    }
    const expected = puzzle.solution[step];
    if (!expected || step % 2) return;
    const c = new Chess(fen);
    let m;
    try {
      m = c.move({ from, to, promotion: promotion ?? "q" });
    } catch {
      return;
    }
    if (!m) return;
    const checkmate = c.isCheckmate();
    const acceptedMove = acceptsPuzzleMove(
      expected,
      {
        from,
        to,
        promotion,
      },
      puzzle.theme,
      checkmate,
    );
    if (!acceptedMove) {
      soundEngine.play("blunder");
      setStreak(0);
      if (mode === "rush" && rushActive) {
        const nextLives = rushLives - 1;
        setRushLives(nextLives);
        if (nextLives <= 0) {
          finishRush(rushScoreRef.current);
        } else {
          setMessage(
            `Strike! ${nextLives} ${nextLives === 1 ? "life" : "lives"} left — try again.`,
          );
        }
        return;
      }
      if (!hadMiss && !home && mode === "rated" && !hintUsed) {
        const delta = s.recordPuzzleResult(puzzle.id, puzzle.rating, false);
        if (delta !== 0) setRatingDelta(delta);
      }
      setHadMiss(true);
      setMessage("Not quite. " + puzzle.hintText);
      return;
    }

    setHint(false);
    setMessage("");
    setFen(c.fen());
    setLastPlayed({ from: m.from, to: m.to });
    const nextPlayedLine = [...playedLine, m.san];
    setPlayedLine(nextPlayedLine);
    if (checkmate || step === puzzle.solution.length - 1) {
      puzzleCompletedRef.current = true;
      advance(puzzle.solution.length);
      setSolvedNote(
        explainVerifiedLine(puzzle.fen, nextPlayedLine, puzzle.theme),
      );
      s.solve(puzzle.id);
      soundEngine.play("brilliant");

      if (mode === "rush" && rushActive) {
        const nextScore = rushScore + 1;
        rushScoreRef.current = nextScore;
        setRushScore(nextScore);
        // Auto-advance immediately to escalating rating in Puzzle Rush!
        timer.current = window.setTimeout(() => {
          timer.current = undefined;
          const deadline = rushDeadline.current;
          if (deadline === null || performance.now() >= deadline) {
            finishRush(nextScore);
            return;
          }
          loadNext("All", Math.min(1550, 600 + nextScore * 55));
        }, 520);
        return;
      }

      if (!hadMiss && !hintUsed && !home && mode === "rated") {
        const delta = s.recordPuzzleResult(puzzle.id, puzzle.rating, true);
        if (delta !== 0) {
          setRatingDelta(delta);
          setStreak((prev) => prev + 1);
        }
      }
      return;
    }

    soundEngine.play(m.captured ? "capture" : "move");
    advance(step + 1);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (mode === "rush") {
        const deadline = rushDeadline.current;
        if (deadline === null || performance.now() >= deadline) {
          finishRush(rushScoreRef.current);
          return;
        }
      }
      let reply;
      try {
        reply = c.move(puzzle.solution[step + 1]);
      } catch {
        return;
      }
      if (!reply) return;
      setPlayedLine((previous) => [...previous, reply.san]);
      setLastPlayed({ from: reply.from, to: reply.to });
      setFen(c.fen());
      advance(step + 2);
      soundEngine.play(reply.captured ? "capture" : "move");
    }, 420);
  }

  const last = lastPlayed ?? puzzle.solution[step - 1];
  const alreadyRated = !home && s.ratedPuzzleIds.includes(puzzle.id);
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
      {!home && (
        <div className="puzzle-controls-before-board">
          <div
            className="segments puzzle-mode-tabs"
            role="group"
            aria-label="Puzzle mode"
          >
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
              Puzzle Rush
            </button>
          </div>
          <span
            className="puzzle-rating-status"
            data-status={
              mode === "rush" || hintUsed || alreadyRated ? "practice" : "rated"
            }
            aria-live="polite"
          >
            {mode === "rush"
              ? "Practice · no rating change"
              : hintUsed
                ? "Practice · hint used"
                : alreadyRated
                  ? "Practice · already rated"
                  : "Rated · first attempt"}
          </span>
          {mode === "rush" && (
            <div className="rush-hud">
              <div>
                <small>Time</small>
                <strong>{formatClock(rushSec)}</strong>
              </div>
              <div>
                <small>Score</small>
                <strong>{rushScore}</strong>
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
          )}
        </div>
      )}
      <div className="board-frame" ref={boardFrameRef}>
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
      </div>
      <aside className="lesson">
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
              ? solvedNote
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
            ) : mode === "rush" && done ? (
              <span className="muted" aria-live="polite">
                Next puzzle loading…
              </span>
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
            ) : mode === "rush" ? (
              <p className="puzzle-rush-guidance">
                Solve each line before the clock runs out. No skips or hints in
                Rush.
              </p>
            ) : (
              <>
                <button
                  className="sub"
                  disabled={!!(step % 2)}
                  aria-pressed={hint}
                  onClick={() => {
                    const next = !hint;
                    setHint(next);
                    if (next) {
                      if (!hintUsed && !home && mode === "rated") {
                        s.recordPuzzleResult(
                          puzzle.id,
                          puzzle.rating,
                          false,
                          true,
                        );
                      }
                      setHintUsed(true);
                    }
                  }}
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
        {home ? (
          <Progress />
        ) : mode !== "rush" ? (
          <section className="panel training">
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
                {DYNAMIC_PUZZLE_POOL.length} dynamic White &amp; Black tactics ·
                adapts to your {s.puzzleRating} puzzle rating.
              </p>
            </>
          </section>
        ) : null}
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
