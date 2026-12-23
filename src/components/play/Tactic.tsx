"use client";
import { Chess, type Square } from "chess.js";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle,
  Eye,
  Lightbulb,
  ArrowCounterClockwise,
  Fire,
  Heart,
  Lightning,
  Shuffle,
  Trophy,
} from "@phosphor-icons/react";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { PUZZLE_THEMES, type TacticalPuzzle } from "@/lib/puzzles";
import {
  DYNAMIC_PUZZLE_POOL,
  acceptsPuzzleMove,
  explainVerifiedLine,
  pickAdaptivePuzzle,
} from "@/lib/puzzleEngine";
import {
  getLoadedPuzzleBank,
  getStepHint,
  hydrateBankEntry,
  loadDailyPuzzle,
  loadPuzzleBank,
  pickBankEntry,
  type BankPuzzleEntry,
} from "@/lib/puzzleBank";
import type { MoveClassification } from "@/lib/tokens";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { soundEngine } from "@/lib/sound";

type PuzzleMode = "rated" | "rush" | "daily";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function selectFreshPuzzle(params: {
  entries: readonly BankPuzzleEntry[];
  targetRating: number;
  theme: string;
  excludeIds: ReadonlySet<string>;
  seenOrder: readonly string[];
  currentId?: string;
  isRush?: boolean;
}): TacticalPuzzle {
  const {
    entries,
    targetRating,
    theme,
    excludeIds,
    seenOrder,
    currentId,
    isRush = false,
  } = params;

  if (entries.length > 0) {
    // Try up to 4 hydrated candidates in case an entry ever fails validation
    const tried = new Set<string>(excludeIds);
    for (let attempt = 0; attempt < 4; attempt++) {
      const entry = pickBankEntry({
        entries,
        targetRating,
        theme,
        excludeIds: tried,
        seenOrder,
        currentId,
        ratingWindow: isRush ? 130 : 175,
        allowSpread: !isRush,
      });
      if (!entry) break;
      const hydrated = hydrateBankEntry(entry);
      if (hydrated) return hydrated;
      tried.add(entry.id);
    }
  }

  return pickAdaptivePuzzle({
    targetRating,
    theme,
    excludeIds,
    seenOrder,
    currentId,
  });
}

export function Tactic({ home = false }: { home?: boolean }) {
  const s = useDesignStore();
  const recordRushScore = useDesignStore((state) => state.recordRushScore);
  const markPuzzleSeen = useDesignStore((state) => state.markPuzzleSeen);
  const reducedMotion = useEffectiveReducedMotion();

  const [mode, setMode] = useState<PuzzleMode>("rated");
  const [theme, setTheme] = useState<string>("All");
  const [bankCount, setBankCount] = useState<number>(
    () => getLoadedPuzzleBank().length || DYNAMIC_PUZZLE_POOL.length,
  );
  const [dailyLoading, setDailyLoading] = useState(false);

  const seenRef = useRef<Set<string>>(new Set());
  const rushSeenRef = useRef<Set<string>>(new Set());
  const interactedRef = useRef(false);
  const loadTokenRef = useRef(0);

  const [puzzle, setPuzzle] = useState<TacticalPuzzle>(() => {
    const state = useDesignStore.getState();
    const exclude = new Set<string>([
      ...(state.seenPuzzleIds ?? []),
      ...(state.ratedPuzzleIds ?? []),
    ]);
    return selectFreshPuzzle({
      entries: getLoadedPuzzleBank(),
      targetRating: state.puzzleRating || 900,
      theme: "All",
      excludeIds: exclude,
      seenOrder: state.seenPuzzleIds ?? [],
    });
  });

  const [fen, setFen] = useState<string>(() =>
    puzzle.preFen && puzzle.setupMove && !reducedMotion
      ? puzzle.preFen
      : puzzle.fen,
  );
  const [settingUp, setSettingUp] = useState<boolean>(
    () => Boolean(puzzle.preFen && puzzle.setupMove && !reducedMotion),
  );
  const [step, advance] = useState(0);
  const [message, setMessage] = useState("");
  const [solvedNote, setSolvedNote] = useState(puzzle.solvedNote);
  const [playedLine, setPlayedLine] = useState<string[]>([]);
  const [lastPlayed, setLastPlayed] = useState<{
    from: Square;
    to: Square;
  } | null>(() =>
    puzzle.setupMove && (!puzzle.preFen || reducedMotion)
      ? { from: puzzle.setupMove.from, to: puzzle.setupMove.to }
      : null,
  );
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [hadMiss, setHadMiss] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState(false);
  const [showingSolution, setShowingSolution] = useState(false);
  const [streak, setStreak] = useState(0);
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const [attempt, reset] = useState(0);
  const [feedbackBadge, setFeedbackBadge] = useState<{
    square: Square;
    classification: MoveClassification;
    fxKey: number;
  } | null>(null);
  const feedbackSeqRef = useRef(1);

  // Puzzle Rush state (3 minutes, 3 lives, escalating difficulty)
  const [rushActive, setRushActive] = useState(false);
  const [rushScore, setRushScore] = useState(0);
  const [rushLives, setRushLives] = useState(3);
  const [rushSec, setRushSec] = useState(180);
  const [rushOver, setRushOver] = useState(false);
  const [rushStarted, setRushStarted] = useState(false);

  const timer = useRef<number | undefined>(undefined);
  const setupTimer = useRef<number | undefined>(undefined);
  const solutionTimer = useRef<number | undefined>(undefined);
  const rushDeadline = useRef<number | null>(null);
  const rushFinalized = useRef(false);
  const rushScoreRef = useRef(0);
  const rushEnabledRef = useRef(false);
  const puzzleCompletedRef = useRef(false);
  const boardFrameRef = useRef<HTMLDivElement | null>(null);

  const clearAllTimers = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(setupTimer.current);
    clearTimeout(solutionTimer.current);
    timer.current = undefined;
    setupTimer.current = undefined;
    solutionTimer.current = undefined;
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  // Animate opponent's setup blunder move on initial puzzle mount
  useEffect(() => {
    seenRef.current.add(puzzle.id);
    if (mode !== "daily") markPuzzleSeen(puzzle.id);
    if (!puzzle.preFen || !puzzle.setupMove || reducedMotion) return;
    setSettingUp(true);
    setFen(puzzle.preFen);
    setLastPlayed(null);
    const setupMove = puzzle.setupMove;
    const targetFen = puzzle.fen;
    setupTimer.current = window.setTimeout(() => {
      setupTimer.current = undefined;
      setFen(targetFen);
      setLastPlayed({ from: setupMove.from, to: setupMove.to });
      setSettingUp(false);
    }, 240);
    return () => {
      clearTimeout(setupTimer.current);
      setupTimer.current = undefined;
    };
    // Run only when a fresh puzzle instance loads (keyed by attempt + puzzle.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id, attempt]);

  const loadPuzzle = useCallback(
    (next: TacticalPuzzle, options?: { trackSeen?: boolean }) => {
      clearAllTimers();
      const trackSeen = options?.trackSeen ?? true;
      seenRef.current.add(next.id);
      if (trackSeen) {
        useDesignStore.getState().markPuzzleSeen(next.id);
      }
      interactedRef.current = false;
      puzzleCompletedRef.current = false;
      setPuzzle(next);
      const shouldAnimateSetup = Boolean(
        next.preFen && next.setupMove && !reducedMotion,
      );
      setFen(shouldAnimateSetup && next.preFen ? next.preFen : next.fen);
      setSettingUp(shouldAnimateSetup);
      setSolvedNote(next.solvedNote);
      setPlayedLine([]);
      setLastPlayed(
        !shouldAnimateSetup && next.setupMove
          ? { from: next.setupMove.from, to: next.setupMove.to }
          : null,
      );
      advance(0);
      setHintStage(0);
      setHintUsed(false);
      setHadMiss(false);
      setRevealedSolution(false);
      setShowingSolution(false);
      setRatingDelta(null);
      setFeedbackBadge(null);
      setMessage("");
      reset((v) => v + 1);
    },
    [clearAllTimers, reducedMotion],
  );

  const openDaily = useCallback(async () => {
    const token = ++loadTokenRef.current;
    clearAllTimers();
    rushEnabledRef.current = false;
    rushDeadline.current = null;
    setRushStarted(false);
    setRushActive(false);
    setRushOver(false);
    setMode("daily");
    setDailyLoading(true);

    const bank =
      getLoadedPuzzleBank().length > 0
        ? getLoadedPuzzleBank()
        : await loadPuzzleBank();
    if (bank.length > 0) setBankCount(bank.length);

    const day = useDesignStore.getState().day;
    const daily = await loadDailyPuzzle(day, bank);
    if (token !== loadTokenRef.current) return;
    setDailyLoading(false);
    if (daily) {
      loadPuzzle(daily, { trackSeen: false });
    }
  }, [clearAllTimers, loadPuzzle]);

  // Ensure the 2,200+ real-game CC0 bank is loaded; if initial mount used fallback
  // before the bank arrived and the player hasn't moved yet, upgrade seamlessly!
  useEffect(() => {
    let active = true;
    const params =
      !home && typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    if (params?.get("daily") === "1") {
      void openDaily();
      return () => {
        active = false;
      };
    }

    if (getLoadedPuzzleBank().length > 0) {
      setBankCount(getLoadedPuzzleBank().length);
      return () => {
        active = false;
      };
    }

    void loadPuzzleBank().then((entries) => {
      if (!active || entries.length === 0) return;
      setBankCount(entries.length);
      if (!interactedRef.current && !puzzle.isRealGame) {
        const state = useDesignStore.getState();
        const exclude = new Set<string>([
          ...seenRef.current,
          ...(state.seenPuzzleIds ?? []),
          ...(state.ratedPuzzleIds ?? []),
        ]);
        const fresh = selectFreshPuzzle({
          entries,
          targetRating: state.puzzleRating || 900,
          theme: "All",
          excludeIds: exclude,
          seenOrder: state.seenPuzzleIds ?? [],
          currentId: puzzle.id,
        });
        loadPuzzle(fresh);
      }
    });
    return () => {
      active = false;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishRush = useCallback(
    (score: number) => {
      if (rushFinalized.current) return;
      rushFinalized.current = true;
      rushEnabledRef.current = false;
      clearAllTimers();
      rushDeadline.current = null;
      recordRushScore(score);
      setRushOver(true);
      setRushActive(false);
      setRushStarted(false);
      setRushSec(0);
      setMessage(`Rush complete! Final score: ${score}.`);
    },
    [clearAllTimers, recordRushScore],
  );

  // Start the clock once a meaningful portion of the Rush board is visible.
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
    | "w"
    | "b";
  const done = step === puzzle.solution.length;
  const totalPlayerMoves = Math.ceil(puzzle.solution.length / 2);
  const currentPlayerMoveNum = Math.min(
    totalPlayerMoves,
    Math.floor(step / 2) + 1,
  );

  function loadNext(
    overrideTheme?: string,
    overrideTarget?: number,
    isRushRun = mode === "rush",
  ) {
    loadTokenRef.current += 1;
    const state = useDesignStore.getState();
    const exclude = isRushRun
      ? new Set<string>([...rushSeenRef.current, puzzle.id])
      : new Set<string>([
          ...seenRef.current,
          ...(state.seenPuzzleIds ?? []),
          ...(state.ratedPuzzleIds ?? []),
          puzzle.id,
        ]);

    const next = selectFreshPuzzle({
      entries: getLoadedPuzzleBank(),
      targetRating: overrideTarget ?? (state.puzzleRating || 900),
      theme: overrideTheme ?? theme,
      excludeIds: exclude,
      seenOrder: state.seenPuzzleIds ?? [],
      currentId: puzzle.id,
      isRush: isRushRun,
    });

    if (isRushRun) rushSeenRef.current.add(next.id);
    loadPuzzle(next, { trackSeen: !isRushRun });
  }

  function startRush() {
    loadTokenRef.current += 1;
    clearAllTimers();
    rushSeenRef.current.clear();
    setMode("rush");
    setDailyLoading(false);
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
    loadNext("All", 520, true);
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
    if (nextMode === "daily") {
      void openDaily();
      return;
    }
    loadTokenRef.current += 1;
    clearAllTimers();
    rushEnabledRef.current = false;
    rushDeadline.current = null;
    setDailyLoading(false);
    setRushStarted(false);
    setMode("rated");
    setRushActive(false);
    setRushOver(false);
    loadNext(theme, undefined, false);
  }

  function selectTheme(nextTheme: string) {
    setTheme(nextTheme);
    if (mode === "daily") {
      setMode("rated");
      setDailyLoading(false);
    }
    loadNext(nextTheme, undefined, false);
  }

  function revealFullSolution() {
    if (done || showingSolution || mode === "rush") return;
    clearAllTimers();
    interactedRef.current = true;
    setSettingUp(false);
    setShowingSolution(true);
    setRevealedSolution(true);
    setHintStage(0);
    setStreak(0);
    if (!hadMiss && !hintUsed && !home && mode === "rated") {
      const delta = s.recordPuzzleResult(puzzle.id, puzzle.rating, false);
      if (delta !== 0) setRatingDelta(delta);
    }
    setHadMiss(true);
    setMessage("Playing out the winning line…");

    const chess = new Chess(puzzle.fen);
    const sanSoFar: string[] = [];
    for (let i = 0; i < step; i++) {
      const prev = chess.move(puzzle.solution[i]);
      if (prev) sanSoFar.push(prev.san);
    }

    let cursor = step;
    const playStep = () => {
      if (cursor >= puzzle.solution.length) {
        puzzleCompletedRef.current = true;
        setShowingSolution(false);
        setMessage("");
        setSolvedNote(explainVerifiedLine(puzzle.fen, sanSoFar, puzzle.theme));
        return;
      }
      const nextStep = puzzle.solution[cursor];
      let mv;
      try {
        mv = chess.move(nextStep);
      } catch {
        setShowingSolution(false);
        return;
      }
      if (!mv) {
        setShowingSolution(false);
        return;
      }
      sanSoFar.push(mv.san);
      setPlayedLine([...sanSoFar]);
      setLastPlayed({ from: mv.from, to: mv.to });
      setFen(chess.fen());
      cursor += 1;
      advance(cursor);
      soundEngine.play(mv.captured ? "capture" : "move");
      if (cursor >= puzzle.solution.length) {
        puzzleCompletedRef.current = true;
        setShowingSolution(false);
        setMessage("");
        setSolvedNote(explainVerifiedLine(puzzle.fen, sanSoFar, puzzle.theme));
        return;
      }
      solutionTimer.current = window.setTimeout(
        playStep,
        reducedMotion ? 160 : 540,
      );
    };

    playStep();
  }

  function move(from: Square, to: Square, promotion?: string) {
    if (
      settingUp ||
      showingSolution ||
      puzzleCompletedRef.current ||
      (mode === "rush" && rushOver)
    )
      return;
    interactedRef.current = true;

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
      { from, to, promotion },
      puzzle.theme,
      checkmate,
    );

    if (!acceptedMove) {
      soundEngine.play("blunder");
      setStreak(0);
      setFeedbackBadge({
        square: to,
        classification: "mistake",
        fxKey: ++feedbackSeqRef.current,
      });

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
      setMessage(
        puzzle.isRealGame
          ? "Not quite — look for a stronger forcing move, or use Hint."
          : "Not quite. " + puzzle.hintText,
      );
      return;
    }

    setHintStage(0);
    setMessage("");
    setFen(c.fen());
    setLastPlayed({ from: m.from, to: m.to });
    const nextPlayedLine = [...playedLine, m.san];
    setPlayedLine(nextPlayedLine);

    if (checkmate || step === puzzle.solution.length - 1) {
      puzzleCompletedRef.current = true;
      advance(puzzle.solution.length);
      setFeedbackBadge({
        square: m.to,
        classification: "best",
        fxKey: ++feedbackSeqRef.current,
      });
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
          loadNext("All", Math.min(2350, 520 + nextScore * 65), true);
        }, 480);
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

    // Correct intermediate move in a multi-move combination!
    soundEngine.play(m.captured ? "capture" : "move");
    setFeedbackBadge({
      square: m.to,
      classification: "great",
      fxKey: ++feedbackSeqRef.current,
    });
    setMessage("Good move! Keep going…");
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
      setMessage("Find the continuation.");
      soundEngine.play(reply.captured ? "capture" : "move");
    }, 380);
  }

  const expectedMove = puzzle.solution[step];
  const stepHint =
    expectedMove && !done ? getStepHint(fen, expectedMove) : null;
  const last = lastPlayed ?? puzzle.solution[step - 1] ?? null;
  const alreadyRated =
    !home && mode === "rated" && s.ratedPuzzleIds.includes(puzzle.id);
  const dailySolvedToday = Boolean(
    s.activity[s.day]?.puzzles.some((id) => id.startsWith("daily-")),
  );
  const activeTurnLabel = settingUp
    ? sideToMove === "w"
      ? "Black playing…"
      : "White playing…"
    : step % 2 === 0
      ? sideToMove === "w"
        ? "White to move"
        : "Black to move"
      : sideToMove === "w"
        ? "Black replying…"
        : "White replying…";
  const opponentLabel = sideToMove === "w" ? "Black" : "White";

  // Chess.com behavior: don't spoil the tactical motif before solving in "All" mode
  const hideThemeSpoiler =
    Boolean(puzzle.isRealGame) &&
    theme === "All" &&
    !done &&
    !revealedSolution;
  const eyebrowText = done
    ? revealedSolution
      ? `Solution · ${puzzle.theme}`
      : `Solved · ${puzzle.theme}`
    : hideThemeSpoiler
      ? mode === "daily"
        ? `Daily Challenge · ${activeTurnLabel}`
        : activeTurnLabel
      : `${puzzle.theme} · ${activeTurnLabel}`;

  const headingText = done
    ? revealedSolution
      ? puzzle.title
      : puzzle.isRealGame
        ? `${puzzle.title}!`
        : "Nicely played!"
    : hideThemeSpoiler
      ? step > 0
        ? `Move ${currentPlayerMoveNum} of ${totalPlayerMoves}`
        : "Find the best move"
      : puzzle.title;

  const bodyText = dailyLoading
    ? "Loading today's Daily Challenge…"
    : done
      ? solvedNote
      : hintStage === 2 && stepHint
        ? stepHint.exact
        : hintStage === 1 && stepHint
          ? stepHint.nudge
          : message ||
            (step > 0
              ? "Find the finish."
              : puzzle.setupMoveSan
                ? `${opponentLabel} played ${puzzle.setupMoveSan} — find the best response.`
                : puzzle.prompt.split(" · ").at(-1));

  const motifPills =
    done && puzzle.themes && puzzle.themes.length > 0
      ? puzzle.themes.slice(0, 4)
      : [];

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
            <button
              type="button"
              aria-pressed={mode === "daily"}
              onClick={() => switchMode("daily")}
            >
              {dailySolvedToday ? (
                <CheckCircle weight="fill" color="#17D674" />
              ) : (
                <CalendarCheck weight="fill" />
              )}
              Daily
            </button>
          </div>
          <span
            className="puzzle-rating-status"
            data-status={
              mode === "rush" ||
              mode === "daily" ||
              hintUsed ||
              alreadyRated
                ? "practice"
                : "rated"
            }
            aria-live="polite"
          >
            {mode === "rush"
              ? "Rush · escalating difficulty"
              : mode === "daily"
                ? dailySolvedToday
                  ? "Daily challenge · completed today"
                  : "Daily challenge · unrated"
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
            !done &&
            !settingUp &&
            !showingSolution &&
            !dailyLoading &&
            step % 2 === 0 &&
            !(mode === "rush" && rushOver)
          }
          onMove={move}
          lastMove={last}
          hintSquares={
            !done && expectedMove && hintStage >= 1
              ? {
                  from: expectedMove.from,
                  to: hintStage === 2 ? expectedMove.to : expectedMove.from,
                }
              : null
          }
          arrows={
            !done && expectedMove && hintStage === 2
              ? [{ from: expectedMove.from, to: expectedMove.to }]
              : []
          }
          moveBadge={feedbackBadge}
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
            {eyebrowText}
            <span>{puzzle.rating}</span>
          </div>
          <h2>{headingText}</h2>
          <p aria-live="polite">{bodyText}</p>
          {motifPills.length > 0 && (
            <div className="puzzle-motif-pills" aria-label="Tactical themes">
              {motifPills.map((tag) => (
                <span key={tag} className="puzzle-motif-pill">
                  {tag}
                </span>
              ))}
            </div>
          )}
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
                <button
                  className="sub"
                  onClick={() => loadPuzzle(puzzle, { trackSeen: false })}
                >
                  <ArrowCounterClockwise />
                  Retry
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (mode === "daily") {
                      switchMode("rated");
                    } else {
                      loadNext();
                    }
                  }}
                >
                  {mode === "daily" ? "Play Rated Puzzles" : "Next puzzle"}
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
                  disabled={!!(step % 2) || settingUp || showingSolution}
                  aria-pressed={hintStage > 0}
                  onClick={() => {
                    if (hintStage < 2) {
                      if (!hintUsed && !home && mode === "rated") {
                        s.recordPuzzleResult(
                          puzzle.id,
                          puzzle.rating,
                          false,
                          true,
                        );
                      }
                      setHintUsed(true);
                      setHintStage((prev) => (prev === 0 ? 1 : 2));
                    } else {
                      setHintStage(0);
                    }
                  }}
                >
                  <Lightbulb weight={hintStage > 0 ? "fill" : "regular"} />
                  {hintStage === 0
                    ? "Hint"
                    : hintStage === 1
                      ? "Show move"
                      : "Hide hint"}
                </button>
                {hadMiss && !showingSolution && (
                  <button
                    className="sub"
                    disabled={!!(step % 2) || settingUp}
                    onClick={revealFullSolution}
                  >
                    <Eye />
                    Solution
                  </button>
                )}
                {mode !== "daily" && (
                  <button
                    className="quiet"
                    disabled={showingSolution}
                    onClick={() => {
                      setStreak(0);
                      loadNext();
                    }}
                  >
                    {home ? <Shuffle /> : null}
                    {home ? "New puzzle" : "Skip"}
                    {!home ? <ArrowRight /> : null}
                  </button>
                )}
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
                    aria-pressed={mode === "rated" && theme === t}
                    onClick={() => selectTheme(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <p className="muted">
                {bankCount.toLocaleString()} verified real-game tactics · adapts
                to your {s.puzzleRating} rating without repeating seen puzzles.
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
      <Link href="/puzzles" className="sub goals-link">
        Rated puzzles, Rush &amp; Daily
        <ArrowRight />
      </Link>
    </section>
  );
}
