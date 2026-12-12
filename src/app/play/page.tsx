"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Chess, type Square } from "chess.js";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  ChartBar,
  Crown,
  Eye,
  EyeSlash,
  Flag,
  Handshake,
  Lightbulb,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerSlash,
  X,
} from "@phosphor-icons/react";
import { TempoBoard, type BoardArrow } from "@/components/chess/TempoBoard";
import { BotAvatar, type BotMood } from "@/components/chess/BotAvatar";
import { ClockPill } from "@/components/ui/ClockPill";
import { SummaryReviewPanel } from "@/components/play/SummaryReviewPanel";
import {
  computeMaterial,
  getBestHintMove,
  pickBotMove,
} from "@/engine/chessEngine";
import {
  analyzeSingleMove,
  buildFullReview,
  cpToWinPercent,
  type AnalyzedMove,
} from "@/engine/reviewEngine";
import {
  BOARD_THEMES,
  BOT_ROSTER,
  MOVE_CLASSIFICATIONS,
  TIME_PRESETS,
} from "@/lib/tokens";
import { EASE_DECISIVE, SPRINGS, getTieredTransition } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

const PIECE_UNICODE: Record<string, string> = {
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

function BotArenaInner() {
  const searchParams = useSearchParams();
  const reduced = useEffectiveReducedMotion();

  const {
    boardTheme,
    soundEnabled,
    showLegalDots,
    displayName,
    setBoardTheme,
    setSoundEnabled,
    setShowLegalDots,
    recordBotCrown,
    saveCompletedGame,
  } = useDesignStore();

  const botId = searchParams.get("bot") ?? "milo-250";
  const initialSide = searchParams.get("side") === "b" ? "b" : "w";
  const initialMode = searchParams.get("mode") === "coach" ? "coach" : "focus";
  const tcId = searchParams.get("tc") ?? "untimed";

  const bot = React.useMemo(
    () => BOT_ROSTER.find((b) => b.id === botId) ?? BOT_ROSTER[0],
    [botId]
  );
  const tcPreset = React.useMemo(
    () => TIME_PRESETS.find((t) => t.id === tcId) ?? TIME_PRESETS[7],
    [tcId]
  );
  const isTimed = tcPreset.baseSec > 0;

  const [playerColor, setPlayerColor] = React.useState<"w" | "b">(initialSide);
  const [orientation, setOrientation] = React.useState<"w" | "b">(initialSide);
  const [mode, setMode] = React.useState<"focus" | "coach">(initialMode);

  // Core chess state
  const [chess, setChess] = React.useState(() => new Chess());
  const [analyzedMoves, setAnalyzedMoves] = React.useState<AnalyzedMove[]>([]);
  const [viewPly, setViewPly] = React.useState<number>(0);
  const [fxKey, setFxKey] = React.useState(0);
  const [botMood, setBotMood] = React.useState<BotMood>("idle");
  const [botLine, setBotLine] = React.useState<string>(bot.chatter.opening);
  const [hint, setHint] = React.useState<{
    from: Square;
    to: Square;
    san: string;
  } | null>(null);

  // Retry Mistake state
  const [retryTarget, setRetryTarget] = React.useState<{
    ply: number;
    expectedSan: string | null;
    fenBefore: string;
    feedback: string | null;
  } | null>(null);

  // Clocks (ms)
  const [whiteMs, setWhiteMs] = React.useState(tcPreset.baseSec * 1000);
  const [blackMs, setBlackMs] = React.useState(tcPreset.baseSec * 1000);
  const [whiteIncPulse, setWhiteIncPulse] = React.useState(0);
  const [blackIncPulse, setBlackIncPulse] = React.useState(0);

  // Match result & overlays
  const [gameOver, setGameOver] = React.useState<{
    result: "win" | "loss" | "draw";
    termination: string;
    winner: "w" | "b" | "draw";
  } | null>(null);
  const [summarySheetOpen, setSummarySheetOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [confirmResign, setConfirmResign] = React.useState(false);

  const botTimerRef = React.useRef<number | null>(null);
  const savedOnceRef = React.useRef(false);

  // Derived full game review (always silently up to date!)
  const review = React.useMemo(
    () => buildFullReview(analyzedMoves),
    [analyzedMoves]
  );

  // Current displayed FEN & move (supports scrubbing history cleanly!)
  const displayedFen = React.useMemo(() => {
    if (retryTarget) return retryTarget.fenBefore;
    if (viewPly === 0) return new Chess().fen();
    return analyzedMoves[viewPly - 1]?.fenAfter ?? chess.fen();
  }, [retryTarget, viewPly, analyzedMoves, chess]);

  const displayedMove =
    !retryTarget && viewPly > 0 ? analyzedMoves[viewPly - 1] ?? null : null;

  const isViewingLive = !retryTarget && viewPly === analyzedMoves.length;

  const displayedChess = React.useMemo(
    () => new Chess(displayedFen),
    [displayedFen]
  );
  const material = React.useMemo(
    () => computeMaterial(displayedChess),
    [displayedChess]
  );

  // 60fps local clock tick for timed bot games
  React.useEffect(() => {
    if (!isTimed || gameOver || analyzedMoves.length < 2) return;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (chess.turn() === "w") {
        setWhiteMs((prev) => {
          const next = Math.max(0, prev - dt);
          if (next <= 0) {
            finalizeGame("b", "White ran out of time");
          }
          return next;
        });
      } else {
        setBlackMs((prev) => {
          const next = Math.max(0, prev - dt);
          if (next <= 0) {
            finalizeGame("w", "Black ran out of time");
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTimed, gameOver, analyzedMoves.length, chess]);

  const finalizeGame = React.useCallback(
    (winner: "w" | "b" | "draw", termination: string, movesSnapshot?: AnalyzedMove[], pgnStr?: string) => {
      const result: "win" | "loss" | "draw" =
        winner === "draw" ? "draw" : winner === playerColor ? "win" : "loss";

      setGameOver({ result, termination, winner });
      setBotMood(result === "win" ? "surprised" : "happy");
      setBotLine(result === "win" ? bot.chatter.loss : bot.chatter.win);
      soundEngine.play(result === "win" ? "victory" : "blunder");

      if (!savedOnceRef.current) {
        savedOnceRef.current = true;
        const rev = buildFullReview(movesSnapshot ?? analyzedMoves);
        if (result === "win") {
          recordBotCrown(bot.id, mode === "focus" ? "gold" : "silver");
        }
        saveCompletedGame({
          id: `bot-${Date.now()}`,
          createdAt: Date.now(),
          mode: "bot",
          opponentName: bot.name,
          opponentElo: bot.elo,
          botId: bot.id,
          playerColor,
          result,
          termination,
          timeControlLabel: tcPreset.label,
          summaryModeUsed: mode,
          pgn: pgnStr ?? chess.pgn(),
          playerAccuracy:
            playerColor === "w" ? rev.whiteAccuracy : rev.blackAccuracy,
          opponentAccuracy:
            playerColor === "w" ? rev.blackAccuracy : rev.whiteAccuracy,
          estimatedElo:
            playerColor === "w" ? rev.whiteEstimatedElo : rev.blackEstimatedElo,
          openingName: rev.openingName,
          brilliants:
            playerColor === "w"
              ? rev.whiteCounts.brilliant
              : rev.blackCounts.brilliant,
          blunders:
            playerColor === "w"
              ? rev.whiteCounts.blunder
              : rev.blackCounts.blunder,
        });
      }

      // Automatically reveal Match Summary sheet after a crisp celebration beat!
      window.setTimeout(() => {
        setSummarySheetOpen(true);
      }, 650);
    },
    [
      playerColor,
      bot,
      analyzedMoves,
      mode,
      tcPreset.label,
      chess,
      recordBotCrown,
      saveCompletedGame,
    ]
  );

  // Trigger bot move whenever it's the bot's turn
  const triggerBotTurn = React.useCallback(
    (currentChess: Chess, currentMoves: AnalyzedMove[]) => {
      if (currentChess.isGameOver()) return;
      if (currentChess.turn() === playerColor) return;

      setBotMood("thinking");
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);

      const delay = 520 + Math.floor(Math.random() * 480);
      botTimerRef.current = window.setTimeout(() => {
        const fenBefore = currentChess.fen();
        const chosen = pickBotMove(fenBefore, bot);
        if (!chosen) {
          setBotMood("idle");
          return;
        }

        const nextChess = new Chess();
        if (currentChess.pgn()) nextChess.loadPgn(currentChess.pgn());
        else nextChess.load(fenBefore);

        const played = nextChess.move({
          from: chosen.from,
          to: chosen.to,
          promotion: chosen.promotion ?? "q",
        });
        if (!played) return;

        const sanHistory = [...currentMoves.map((m) => m.san), played.san];
        const analyzed = analyzeSingleMove({
          fenBefore,
          fenAfter: nextChess.fen(),
          from: played.from,
          to: played.to,
          san: played.san,
          color: played.color,
          ply: currentMoves.length + 1,
          sanHistory,
          depth: 1,
        });

        const nextMoves = [...currentMoves, analyzed];
        setChess(nextChess);
        setAnalyzedMoves(nextMoves);
        setViewPly(nextMoves.length);
        setFxKey((k) => k + 1);

        // Apply increment for bot
        if (isTimed && tcPreset.incSec > 0 && nextMoves.length >= 2) {
          if (played.color === "w") {
            setWhiteMs((ms) => ms + tcPreset.incSec * 1000);
            setWhiteIncPulse((k) => k + 1);
          } else {
            setBlackMs((ms) => ms + tcPreset.incSec * 1000);
            setBlackIncPulse((k) => k + 1);
          }
        }

        if (nextChess.inCheck()) soundEngine.play("check");
        else if (played.san === "O-O" || played.san === "O-O-O")
          soundEngine.play("castle");
        else if (played.captured) soundEngine.play("capture");
        else soundEngine.play("move");

        if (analyzed.classification === "blunder") {
          setBotMood("surprised");
          setBotLine(bot.chatter.blundered);
        } else if (played.captured) {
          setBotMood("happy");
          setBotLine(bot.chatter.capture);
        } else {
          setBotMood("idle");
        }
        window.setTimeout(() => setBotMood("idle"), 420);

        if (nextChess.isCheckmate()) {
          finalizeGame(played.color, "Checkmate", nextMoves, nextChess.pgn());
        } else if (nextChess.isStalemate()) {
          finalizeGame("draw", "Stalemate", nextMoves, nextChess.pgn());
        } else if (nextChess.isDraw()) {
          finalizeGame("draw", "Draw", nextMoves, nextChess.pgn());
        }
      }, delay);
    },
    [playerColor, bot, isTimed, tcPreset.incSec, finalizeGame]
  );

  // If player chose Black, bot opens move 1!
  React.useEffect(() => {
    if (playerColor === "b" && analyzedMoves.length === 0 && !gameOver) {
      triggerBotTurn(chess, []);
    }
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerColor]);

  const handlePlayerMove = (
    from: Square,
    to: Square,
    promotion?: "q" | "r" | "b" | "n"
  ) => {
    // Handle Retry Mistake interactive drill mode
    if (retryTarget) {
      const test = new Chess(retryTarget.fenBefore);
      const mv = test.move({ from, to, promotion: promotion ?? "q" });
      if (!mv) return;
      const evalMove = analyzeSingleMove({
        fenBefore: retryTarget.fenBefore,
        fenAfter: test.fen(),
        from: mv.from,
        to: mv.to,
        san: mv.san,
        color: mv.color,
        ply: retryTarget.ply,
        sanHistory: [],
        depth: 2,
      });
      if (
        mv.san === retryTarget.expectedSan ||
        ["brilliant", "great", "best", "good"].includes(evalMove.classification)
      ) {
        soundEngine.play("brilliant");
        setRetryTarget({
          ...retryTarget,
          feedback: `Nailed it! ${mv.san} fixes the mistake cleanly.`,
        });
        window.setTimeout(() => setRetryTarget(null), 1500);
      } else {
        soundEngine.play("blunder");
        setRetryTarget({
          ...retryTarget,
          feedback: `${mv.san} still drops the edge — try ${retryTarget.expectedSan ?? "a safer move"}!`,
        });
      }
      return;
    }

    if (gameOver || !isViewingLive || chess.turn() !== playerColor) return;

    const fenBefore = chess.fen();
    const nextChess = new Chess();
    if (chess.pgn()) nextChess.loadPgn(chess.pgn());
    else nextChess.load(fenBefore);

    const played = nextChess.move({ from, to, promotion: promotion ?? "q" });
    if (!played) return;

    setHint(null);
    setConfirmResign(false);

    const sanHistory = [...analyzedMoves.map((m) => m.san), played.san];
    const analyzed = analyzeSingleMove({
      fenBefore,
      fenAfter: nextChess.fen(),
      from: played.from,
      to: played.to,
      san: played.san,
      color: played.color,
      ply: analyzedMoves.length + 1,
      sanHistory,
      depth: 2,
    });

    const nextMoves = [...analyzedMoves, analyzed];
    setChess(nextChess);
    setAnalyzedMoves(nextMoves);
    setViewPly(nextMoves.length);
    setFxKey((k) => k + 1);

    // Apply increment for player
    if (isTimed && tcPreset.incSec > 0 && nextMoves.length >= 2) {
      if (played.color === "w") {
        setWhiteMs((ms) => ms + tcPreset.incSec * 1000);
        setWhiteIncPulse((k) => k + 1);
      } else {
        setBlackMs((ms) => ms + tcPreset.incSec * 1000);
        setBlackIncPulse((k) => k + 1);
      }
    }

    // Play per-move sound (in Focus Mode, keep sound neutral without spoiling blunder!)
    if (mode === "coach" && analyzed.classification === "brilliant") {
      soundEngine.play("brilliant");
    } else if (
      mode === "coach" &&
      (analyzed.classification === "blunder" || analyzed.classification === "miss")
    ) {
      soundEngine.play("blunder");
    } else if (nextChess.inCheck()) {
      soundEngine.play("check");
    } else if (played.san === "O-O" || played.san === "O-O-O") {
      soundEngine.play("castle");
    } else if (played.captured) {
      soundEngine.play("capture");
    } else {
      soundEngine.play("move");
    }

    if (nextChess.isCheckmate()) {
      finalizeGame(played.color, "Checkmate", nextMoves, nextChess.pgn());
      return;
    }
    if (nextChess.isStalemate()) {
      finalizeGame("draw", "Stalemate", nextMoves, nextChess.pgn());
      return;
    }
    if (nextChess.isDraw()) {
      finalizeGame("draw", "Draw", nextMoves, nextChess.pgn());
      return;
    }

    triggerBotTurn(nextChess, nextMoves);
  };

  const handleUndo = () => {
    if (gameOver || analyzedMoves.length === 0) return;
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    soundEngine.play("click");

    // Rewind back to player's previous turn
    const rewindBy = chess.turn() === playerColor && analyzedMoves.length >= 2 ? 2 : 1;
    const trimmed = analyzedMoves.slice(0, Math.max(0, analyzedMoves.length - rewindBy));
    const rebuilt = new Chess();
    for (const m of trimmed) {
      rebuilt.move({ from: m.from, to: m.to, promotion: "q" });
    }
    setChess(rebuilt);
    setAnalyzedMoves(trimmed);
    setViewPly(trimmed.length);
    setBotMood("idle");
    setHint(null);
  };

  const handleHint = () => {
    if (gameOver || !isViewingLive || chess.turn() !== playerColor) return;
    soundEngine.play("click");
    const best = getBestHintMove(chess.fen(), 2);
    if (best) setHint({ from: best.from, to: best.to, san: best.san });
  };

  const handleRematch = () => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    soundEngine.play("click");
    savedOnceRef.current = false;
    setChess(new Chess());
    setAnalyzedMoves([]);
    setViewPly(0);
    setGameOver(null);
    setSummarySheetOpen(false);
    setRetryTarget(null);
    setHint(null);
    setWhiteMs(tcPreset.baseSec * 1000);
    setBlackMs(tcPreset.baseSec * 1000);
    setBotMood("idle");
    setBotLine(bot.chatter.opening);
    if (playerColor === "b") {
      triggerBotTurn(new Chess(), []);
    }
  };

  const handleModeToggle = (next: "focus" | "coach") => {
    if (next === mode) return;
    soundEngine.play("click");
    setMode(next);
    if (next === "coach" && analyzedMoves.length > 0 && window.innerWidth < 1024) {
      window.setTimeout(() => setSummarySheetOpen(true), 160);
    } else if (next === "focus") {
      setSummarySheetOpen(false);
    }
  };

  // Board arrows: Hint arrow OR Coach refutation arrow when viewing a Mistake/Blunder/Miss
  const boardArrows = React.useMemo<BoardArrow[]>(() => {
    if (hint) {
      return [{ from: hint.from, to: hint.to, color: "#17D674" }];
    }
    if (
      (mode === "coach" || gameOver) &&
      displayedMove &&
      displayedMove.bestMoveFrom &&
      displayedMove.bestMoveTo &&
      ["blunder", "mistake", "miss"].includes(displayedMove.classification)
    ) {
      return [
        {
          from: displayedMove.bestMoveFrom,
          to: displayedMove.bestMoveTo,
          color: "rgba(255,255,255,0.9)",
        },
      ];
    }
    return [];
  }, [hint, mode, gameOver, displayedMove]);

  // Endgame king badges
  const endgameBadges = React.useMemo(() => {
    if (!gameOver || !isViewingLive || gameOver.winner === "draw") return null;
    const board = displayedChess.board();
    let wKing: Square | null = null;
    let bKing: Square | null = null;
    for (const row of board) {
      for (const cell of row) {
        if (cell?.type === "k") {
          if (cell.color === "w") wKing = cell.square;
          else bKing = cell.square;
        }
      }
    }
    return {
      winnerKingSquare: gameOver.winner === "w" ? wKing : bKing,
      loserKingSquare: gameOver.winner === "w" ? bKing : wKing,
    };
  }, [gameOver, isViewingLive, displayedChess]);

  const currentEvalPawns =
    displayedMove?.evalAfterPawns ??
    review.evalSeries[review.evalSeries.length - 1] ??
    0.2;
  const whiteEvalPct = Math.max(
    5,
    Math.min(95, cpToWinPercent(currentEvalPawns * 100))
  );

  const botColor = playerColor === "w" ? "b" : "w";
  const topIsBot = orientation === playerColor;
  const topCaptured =
    topIsBot
      ? botColor === "w"
        ? material.whiteCaptured
        : material.blackCaptured
      : playerColor === "w"
        ? material.whiteCaptured
        : material.blackCaptured;
  const botCaptured =
    topIsBot
      ? playerColor === "w"
        ? material.whiteCaptured
        : material.blackCaptured
      : botColor === "w"
        ? material.whiteCaptured
        : material.blackCaptured;

  const topAdv =
    topIsBot
      ? botColor === "w"
        ? material.whiteAdvantage
        : -material.whiteAdvantage
      : playerColor === "w"
        ? material.whiteAdvantage
        : -material.whiteAdvantage;
  const bottomAdv = -topAdv;

  const showLiveAid = mode === "coach" || Boolean(gameOver);
  const lastPlayerMove = [...analyzedMoves]
    .reverse()
    .find((m) => m.color === playerColor);

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col transition-colors duration-300"
      style={{
        backgroundColor:
          mode === "coach" ? "var(--arena-coach-canvas)" : "var(--arena-canvas)",
      }}
    >
      {/* Top Minimal Arena Header */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/bots"
            onClick={() => soundEngine.play("click")}
            aria-label="Back to bots"
            className="focus-ring flex size-10 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
          >
            <ArrowLeft weight="bold" className="size-5" />
          </Link>
          <span
            className="inline-flex items-center rounded-[10px] px-2.5 py-1 font-mono text-xs font-extrabold italic tracking-wide uppercase whitespace-nowrap"
            style={{
              backgroundColor: "var(--arena-tier-pill)",
              color: "var(--arena-tier-ink)",
            }}
          >
            LEVEL {bot.level} · {bot.elo}
          </span>
        </div>

        {/* Signature Focus <-> Coach Toggle + Settings */}
        <div className="flex items-center gap-1.5">
          <div
            role="radiogroup"
            aria-label="Match Summary visibility during play"
            className="relative grid grid-cols-2 p-0.5 rounded-full border border-white/12 bg-black/30"
          >
            {(["focus", "coach"] as const).map((opt) => {
              const active = mode === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleModeToggle(opt)}
                  className={cn(
                    "focus-ring relative z-10 inline-flex items-center justify-center gap-1.5 px-3 h-7 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors",
                    active ? "text-white" : "text-white/60 hover:text-white"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="live-arena-mode-pill"
                      transition={getTieredTransition(SPRINGS.segmentedPill, reduced)}
                      className="absolute inset-0 -z-10 rounded-full bg-white/18 border border-white/20"
                    />
                  )}
                  {opt === "focus" ? (
                    <EyeSlash weight="bold" className="size-3.5" />
                  ) : (
                    <Eye weight="bold" className="size-3.5 text-[#17D674]" />
                  )}
                  <span>{opt === "focus" ? "Focus" : "Coach"}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.play("click");
              setSettingsOpen(true);
            }}
            aria-label="Open board settings"
            className="focus-ring flex size-10 shrink-0 items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <SlidersHorizontal weight="bold" className="size-5" />
          </button>
        </div>
      </header>

      {/* Main Responsive Stage: Full-Bleed Mobile / Clean 2-Column Desktop */}
      <div className="flex-1 w-full max-w-[1160px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-center lg:gap-8 lg:px-6 lg:pb-6">
        {/* LEFT / CENTER COLUMN: Opponent + Edge-to-Edge Anchored Board + Player */}
        <div className="flex flex-col w-full lg:w-[min(72vh,590px)] shrink-0">
          {/* Top Player Strip (Unboxed — Exact Take Take Take!) */}
          <div className="flex items-center justify-between gap-3 px-4 lg:px-1 pt-1 pb-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <BotAvatar
                bg={bot.avatarBg}
                eyeColor={bot.avatarEye}
                eyeStyle={bot.eyeStyle}
                mood={botMood}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-bold text-white truncate">
                    {bot.name}
                  </span>
                  {topAdv > 0 && (
                    <span className="font-mono text-xs font-bold text-white/75">
                      +{topAdv}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-white/65 truncate">
                  {botMood === "thinking" ? (
                    <span>Thinking…</span>
                  ) : topCaptured.length > 0 ? (
                    <span className="tracking-tighter">
                      {topCaptured.slice(0, 8).map((p) => PIECE_UNICODE[p]).join("")}
                    </span>
                  ) : (
                    <span className="truncate max-w-[210px]">{botLine}</span>
                  )}
                </div>
              </div>
            </div>

            {isTimed && (
              <ClockPill
                timeMs={botColor === "w" ? whiteMs : blackMs}
                active={!gameOver && chess.turn() === botColor && analyzedMoves.length >= 2}
                incrementSec={tcPreset.incSec}
                incrementPulseKey={botColor === "w" ? whiteIncPulse : blackIncPulse}
              />
            )}
          </div>

          {/* ANCHORED CHESSBOARD + RAZOR-THIN HORIZONTAL EVAL STRIP */}
          <div className="relative w-full">
            {/* 5px Eval Strip — reveals cleanly in Coach / Review without shifting board! */}
            <div className="relative h-[5px] w-full bg-black/35 overflow-hidden lg:rounded-t-[10px]">
              <AnimatePresence>
                {showLiveAid && (
                  <motion.div
                    key="top-eval-bar"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="size-full bg-[#242138]"
                  >
                    <motion.div
                      animate={{ width: `${whiteEvalPct}%` }}
                      transition={getTieredTransition(SPRINGS.evalFluid, reduced)}
                      className="h-full bg-[#F5F5FA]"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {showLiveAid && (
              <div
                className="pointer-events-none absolute -top-2.5 right-3 z-30 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums shadow-md border border-white/15 text-white"
                style={{ backgroundColor: "var(--arena-sheet)" }}
              >
                {currentEvalPawns >= 0 ? "+" : ""}
                {currentEvalPawns.toFixed(1)}
              </div>
            )}

            <TempoBoard
              fen={displayedFen}
              orientation={orientation}
              interactive={!gameOver && (isViewingLive || Boolean(retryTarget))}
              allowedColor={retryTarget ? playerColor : playerColor}
              showLegalDots={showLegalDots}
              lastMove={
                displayedMove
                  ? { from: displayedMove.from, to: displayedMove.to }
                  : null
              }
              hintSquares={hint ? { from: hint.from, to: hint.to } : null}
              arrows={boardArrows}
              moveBadge={
                showLiveAid && displayedMove
                  ? {
                      square: displayedMove.to,
                      classification: displayedMove.classification,
                      fxKey,
                    }
                  : null
              }
              endgameBadges={endgameBadges}
              onMove={handlePlayerMove}
              className="lg:rounded-b-[12px] lg:shadow-2xl"
            />
          </div>

          {/* Bottom Player Strip (Unboxed) */}
          <div className="flex items-center justify-between gap-3 px-4 lg:px-1 pt-3 pb-2">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-full font-extrabold text-sm"
                style={{
                  backgroundColor: "var(--arena-player-avatar)",
                  color: "var(--arena-player-avatar-ink)",
                }}
              >
                {(displayName[0] ?? "Y").toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-bold text-white truncate">
                    {displayName}
                  </span>
                  {bottomAdv > 0 && (
                    <span className="font-mono text-xs font-bold text-white/75">
                      +{bottomAdv}
                    </span>
                  )}
                </div>
                {botCaptured.length > 0 && (
                  <div className="text-xs text-white/65 tracking-tighter">
                    {botCaptured.slice(0, 8).map((p) => PIECE_UNICODE[p]).join("")}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {showLiveAid && analyzedMoves.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setSummarySheetOpen(true);
                  }}
                  className="lg:hidden focus-ring inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border border-white/15 bg-white/10 text-white cursor-pointer"
                >
                  <ChartBar weight="bold" className="size-3.5 text-[#17D674]" />
                  <span className="font-mono tabular-nums">
                    {(playerColor === "w"
                      ? review.whiteAccuracy
                      : review.blackAccuracy
                    ).toFixed(0)}
                    %
                  </span>
                </button>
              )}

              {isTimed && (
                <ClockPill
                  timeMs={playerColor === "w" ? whiteMs : blackMs}
                  active={!gameOver && chess.turn() === playerColor && analyzedMoves.length >= 2}
                  incrementSec={tcPreset.incSec}
                  incrementPulseKey={playerColor === "w" ? whiteIncPulse : blackIncPulse}
                />
              )}
            </div>
          </div>

          {/* Mobile Below-Board Adaptive Zone (Hidden on Desktop where Right Panel owns this) */}
          <div className="lg:hidden flex-1 flex flex-col justify-between px-4 pb-5 pt-1">
            {retryTarget ? (
              <div
                className="rounded-[20px] p-3.5 border text-xs text-white space-y-2"
                style={{
                  backgroundColor: "var(--arena-bubble)",
                  borderColor: "var(--arena-bubble-border)",
                }}
              >
                <div className="font-bold text-[#F5C04C]">
                  Retry Mistake — find a better move!
                </div>
                {retryTarget.feedback && (
                  <p className="text-white/85">{retryTarget.feedback}</p>
                )}
                <button
                  type="button"
                  onClick={() => setRetryTarget(null)}
                  className="text-xs font-bold text-[#C5C8FF] underline cursor-pointer"
                >
                  Exit Retry
                </button>
              </div>
            ) : gameOver ? (
              <div className="rounded-[22px] bg-white/[0.08] border border-white/12 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-base font-extrabold text-white">
                      {gameOver.result === "win"
                        ? "You Won!"
                        : gameOver.result === "loss"
                          ? `${bot.name} Won`
                          : "Draw"}
                    </div>
                    <div className="text-xs text-white/70">{gameOver.termination}</div>
                  </div>
                  {gameOver.result === "win" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5C04C]/20 px-2.5 py-1 text-xs font-bold text-[#F5C04C]">
                      <Crown weight="fill" className="size-3.5" />
                      {mode === "focus" ? "Gold Crown" : "Silver Crown"}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSummarySheetOpen(true)}
                    className="btn-tactile-primary focus-ring h-11 rounded-[14px] text-xs font-extrabold cursor-pointer"
                  >
                    Match Summary
                  </button>
                  <button
                    type="button"
                    onClick={handleRematch}
                    className="btn-tactile-secondary focus-ring h-11 rounded-[14px] text-xs font-bold cursor-pointer"
                  >
                    Rematch
                  </button>
                </div>
              </div>
            ) : mode === "coach" && (displayedMove || lastPlayerMove) ? (
              <div className="space-y-2 py-1">
                {displayedMove && (
                  <div className="flex justify-end">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-extrabold shadow-sm"
                      style={{
                        backgroundColor: "var(--arena-user-pill)",
                        color: "var(--arena-user-pill-ink)",
                      }}
                    >
                      <span>{displayedMove.san}</span>
                      <span>
                        {MOVE_CLASSIFICATIONS[displayedMove.classification].symbol}
                      </span>
                    </span>
                  </div>
                )}
                <div
                  className="rounded-[20px] px-4 py-3 border text-[13px] leading-snug text-white"
                  style={{
                    backgroundColor: "var(--arena-bubble)",
                    borderColor: "var(--arena-bubble-border)",
                  }}
                >
                  {(displayedMove ?? lastPlayerMove)?.coachNote}
                </div>
              </div>
            ) : (
              <div className="py-3 text-center text-xs text-white/40">
                Focus Mode · Match Summary recording silently
              </div>
            )}

            {/* Mobile Minimalist Bottom Controls (Exact Take Take Take Calm!) */}
            <div className="flex items-center justify-between pt-3">
              {mode === "focus" ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmResign) {
                        finalizeGame(botColor, "You resigned");
                        setConfirmResign(false);
                      } else {
                        soundEngine.play("click");
                        setConfirmResign(true);
                      }
                    }}
                    aria-label="Resign"
                    className={cn(
                      "focus-ring flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold cursor-pointer transition-colors",
                      confirmResign
                        ? "bg-[#D94424] text-white"
                        : "text-white/70 hover:text-white hover:bg-white/10"
                    )}
                  >
                    <Flag weight="fill" className="size-4" />
                    {confirmResign && <span>Confirm</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play("click");
                      finalizeGame("draw", "Draw by agreement");
                    }}
                    aria-label="Offer draw"
                    className="focus-ring flex size-10 items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Handshake weight="bold" className="size-5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setSummarySheetOpen(true);
                  }}
                  className="focus-ring inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-xs font-bold border border-white/15 bg-white/[0.08] text-white cursor-pointer"
                >
                  <ChartBar weight="bold" className="size-4 text-[#17D674]" />
                  <span>Summary</span>
                </button>
              )}

              <div className="flex items-center gap-1.5">
                {mode === "coach" && !gameOver && (
                  <>
                    <button
                      type="button"
                      onClick={handleUndo}
                      aria-label="Undo move"
                      className="focus-ring flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/18 cursor-pointer"
                    >
                      <ArrowCounterClockwise weight="bold" className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleHint}
                      aria-label="Show hint"
                      className="focus-ring flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/18 cursor-pointer"
                    >
                      <Lightbulb weight="bold" className="size-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={viewPly <= 0}
                  onClick={() => {
                    soundEngine.play("click");
                    setViewPly((p) => Math.max(0, p - 1));
                  }}
                  aria-label="Previous move"
                  className="focus-ring flex size-10 items-center justify-center rounded-full border border-white/18 text-white disabled:opacity-35 cursor-pointer"
                >
                  <CaretLeft weight="bold" className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={viewPly >= analyzedMoves.length}
                  onClick={() => {
                    soundEngine.play("click");
                    setViewPly((p) => Math.min(analyzedMoves.length, p + 1));
                  }}
                  aria-label="Next move"
                  className="focus-ring flex size-10 items-center justify-center rounded-full border border-white/18 text-white disabled:opacity-35 cursor-pointer"
                >
                  <CaretRight weight="bold" className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            DESKTOP SIDE COMPANION PANEL (>= lg) — Calm, Clean, Adaptive
           ============================================================ */}
        <aside
          className="hidden lg:flex w-[370px] max-h-[min(82vh,700px)] flex-col rounded-[26px] border border-white/10 overflow-hidden shadow-2xl"
          style={{ backgroundColor: "var(--arena-sheet)" }}
        >
          {/* Panel Header */}
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-white">
                {gameOver
                  ? "Match Summary"
                  : mode === "coach"
                    ? "Live Coach & Summary"
                    : "Focus Mode"}
              </h2>
              <p className="text-xs text-white/60">
                {gameOver
                  ? gameOver.termination
                  : mode === "coach"
                    ? "Real-time badges & evaluation timeline"
                    : "Summary hidden while playing · Gold Crown"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.play("click");
                setOrientation((o) => (o === "w" ? "b" : "w"));
              }}
              aria-label="Flip board"
              title="Flip board"
              className="focus-ring flex size-9 items-center justify-center rounded-full bg-white/[0.06] text-white/75 hover:text-white cursor-pointer"
            >
              <ArrowsClockwise weight="bold" className="size-4" />
            </button>
          </div>

          {/* Panel Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {retryTarget && (
              <div
                className="rounded-[18px] p-3.5 border text-xs text-white space-y-2"
                style={{
                  backgroundColor: "var(--arena-bubble)",
                  borderColor: "#F5C04C",
                }}
              >
                <div className="font-bold text-[#F5C04C]">
                  Retry Your Mistake — play the better move!
                </div>
                {retryTarget.feedback && <p>{retryTarget.feedback}</p>}
                <button
                  type="button"
                  onClick={() => setRetryTarget(null)}
                  className="font-bold text-[#C5C8FF] underline cursor-pointer"
                >
                  Cancel Retry
                </button>
              </div>
            )}

            {gameOver && (
              <div className="rounded-[20px] bg-white/[0.06] border border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="text-lg font-extrabold text-white">
                    {gameOver.result === "win"
                      ? "Victory!"
                      : gameOver.result === "loss"
                        ? `${bot.name} Won`
                        : "Draw"}
                  </div>
                  <div className="text-xs text-white/65">{gameOver.termination}</div>
                </div>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="btn-tactile-primary focus-ring h-10 px-4 rounded-[12px] text-xs font-extrabold cursor-pointer"
                >
                  Rematch
                </button>
              </div>
            )}

            {showLiveAid ? (
              <SummaryReviewPanel
                review={review}
                playerColor={playerColor}
                activePly={viewPly}
                onSelectPly={(ply) => {
                  setRetryTarget(null);
                  setViewPly(ply);
                  setFxKey((k) => k + 1);
                }}
                onRetryMistake={(ply) => {
                  const mv = analyzedMoves[ply - 1];
                  if (!mv) return;
                  setRetryTarget({
                    ply,
                    expectedSan: mv.bestMoveSan,
                    fenBefore: mv.fenBefore,
                    feedback: null,
                  });
                }}
                compact
              />
            ) : (
              /* Clean Focus Mode Move List (Zero Spoilers) */
              <div className="space-y-3">
                <div className="rounded-[18px] bg-black/20 border border-white/[0.06] p-3.5 text-xs text-white/65 leading-relaxed">
                  Evaluation bar and move badges are hidden so you calculate independently. Your complete Match Summary unlocks automatically at game end.
                </div>

                {analyzedMoves.length > 0 && (
                  <div className="rounded-[18px] bg-black/20 border border-white/[0.06] p-3 max-h-[260px] overflow-y-auto">
                    <div className="grid grid-cols-2 gap-1 font-mono text-xs">
                      {analyzedMoves.map((m) => (
                        <button
                          key={m.ply}
                          type="button"
                          onClick={() => setViewPly(m.ply)}
                          className={cn(
                            "rounded-lg px-2 py-1 text-left cursor-pointer transition-colors",
                            m.ply === viewPly
                              ? "bg-white/15 text-white font-bold"
                              : "text-white/70 hover:bg-white/5"
                          )}
                        >
                          {m.color === "w" ? `${m.moveNumber}. ` : ""}
                          {m.san}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Desktop Panel Footer Controls */}
          <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {!gameOver && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmResign) {
                        finalizeGame(botColor, "You resigned");
                        setConfirmResign(false);
                      } else {
                        soundEngine.play("click");
                        setConfirmResign(true);
                      }
                    }}
                    className={cn(
                      "focus-ring h-9 px-3 rounded-[11px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                      confirmResign
                        ? "bg-[#D94424] text-white"
                        : "bg-white/[0.07] text-white/80 hover:text-white"
                    )}
                  >
                    <Flag weight="fill" className="size-3.5" />
                    <span>{confirmResign ? "Confirm Resign" : "Resign"}</span>
                  </button>
                  {mode === "coach" && (
                    <>
                      <button
                        type="button"
                        onClick={handleUndo}
                        aria-label="Undo"
                        className="focus-ring flex size-9 items-center justify-center rounded-[11px] bg-white/[0.07] text-white/85 hover:text-white cursor-pointer"
                      >
                        <ArrowCounterClockwise weight="bold" className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleHint}
                        aria-label="Hint"
                        className="focus-ring flex size-9 items-center justify-center rounded-[11px] bg-white/[0.07] text-white/85 hover:text-white cursor-pointer"
                      >
                        <Lightbulb weight="bold" className="size-4" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={viewPly <= 0}
                onClick={() => setViewPly((p) => Math.max(0, p - 1))}
                aria-label="Previous move"
                className="focus-ring flex size-9 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
              >
                <CaretLeft weight="bold" className="size-4" />
              </button>
              <button
                type="button"
                disabled={viewPly >= analyzedMoves.length}
                onClick={() =>
                  setViewPly((p) => Math.min(analyzedMoves.length, p + 1))
                }
                aria-label="Next move"
                className="focus-ring flex size-9 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
              >
                <CaretRight weight="bold" className="size-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* MOBILE MATCH SUMMARY BOTTOM SHEET (Anchored Board Underneath!) */}
      <AnimatePresence>
        {summarySheetOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Match Summary"
          >
            <motion.button
              type="button"
              aria-label="Close match summary"
              onClick={() => setSummarySheetOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 cursor-pointer"
              style={{ backgroundColor: "var(--arena-scrim)" }}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={getTieredTransition(SPRINGS.sheetRise, reduced)}
              className="relative z-10 w-full max-h-[84dvh] overflow-y-auto rounded-t-[28px] px-5 pt-3 pb-7 border-t border-white/10 shadow-2xl space-y-4"
              style={{ backgroundColor: "var(--arena-sheet)" }}
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-white/25" />
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-white">
                  Match Summary
                </h2>
                <button
                  type="button"
                  onClick={() => setSummarySheetOpen(false)}
                  aria-label="Close"
                  className="focus-ring flex size-9 items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
                >
                  <X weight="bold" className="size-4" />
                </button>
              </div>

              <SummaryReviewPanel
                review={review}
                playerColor={playerColor}
                activePly={viewPly}
                onSelectPly={(ply) => {
                  setRetryTarget(null);
                  setViewPly(ply);
                  setFxKey((k) => k + 1);
                }}
                onRetryMistake={(ply) => {
                  const mv = analyzedMoves[ply - 1];
                  if (!mv) return;
                  setSummarySheetOpen(false);
                  setRetryTarget({
                    ply,
                    expectedSan: mv.bestMoveSan,
                    fenBefore: mv.fenBefore,
                    feedback: null,
                  });
                }}
              />

              <button
                type="button"
                onClick={() => setSummarySheetOpen(false)}
                className="btn-tactile-primary focus-ring w-full h-12 rounded-[16px] text-sm font-extrabold cursor-pointer"
              >
                {gameOver ? "Inspect Board" : "Continue Playing"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BOARD SETTINGS BOTTOM SHEET (Take Take Take Sheet Grammar + 4 Board Palettes) */}
      <AnimatePresence>
        {settingsOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Board settings"
          >
            <motion.button
              type="button"
              aria-label="Close settings"
              onClick={() => setSettingsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 cursor-pointer"
              style={{ backgroundColor: "var(--arena-scrim)" }}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={getTieredTransition(SPRINGS.sheetRise, reduced)}
              className="relative z-10 w-full max-w-[440px] rounded-t-[28px] sm:rounded-[28px] px-6 pt-3 pb-7 border border-white/10 shadow-2xl space-y-4"
              style={{ backgroundColor: "var(--arena-sheet)" }}
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-white/25 sm:hidden" />
              <div className="flex items-center justify-between pt-1">
                <h2 className="text-lg font-extrabold text-white">
                  Board settings
                </h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close"
                  className="focus-ring flex size-9 items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
                >
                  <X weight="bold" className="size-4" />
                </button>
              </div>

              {/* Legal move dots */}
              <div className="flex items-center justify-between gap-4 py-3 border-y border-white/10">
                <div>
                  <div className="text-sm font-bold text-white">
                    Legal move indicators
                  </div>
                  <div className="text-xs text-white/60">
                    Show dots for squares the selected piece can reach
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showLegalDots}
                  onClick={() => setShowLegalDots(!showLegalDots)}
                  className={cn(
                    "focus-ring relative h-7 w-12 shrink-0 rounded-full p-0.5 cursor-pointer transition-colors",
                    showLegalDots ? "bg-[#6741FF]" : "bg-white/20"
                  )}
                >
                  <motion.span
                    layout
                    transition={SPRINGS.segmentedPill}
                    className={cn(
                      "block size-6 rounded-full bg-white shadow-sm",
                      showLegalDots ? "ml-auto" : "ml-0"
                    )}
                  />
                </button>
              </div>

              {/* Sound toggle */}
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  {soundEnabled ? (
                    <SpeakerHigh weight="bold" className="size-5 text-white/80" />
                  ) : (
                    <SpeakerSlash weight="bold" className="size-5 text-white/80" />
                  )}
                  <span className="text-sm font-bold text-white">
                    Board sound effects
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className={cn(
                    "focus-ring relative h-7 w-12 shrink-0 rounded-full p-0.5 cursor-pointer transition-colors",
                    soundEnabled ? "bg-[#6741FF]" : "bg-white/20"
                  )}
                >
                  <motion.span
                    layout
                    transition={SPRINGS.segmentedPill}
                    className={cn(
                      "block size-6 rounded-full bg-white shadow-sm",
                      soundEnabled ? "ml-auto" : "ml-0"
                    )}
                  />
                </button>
              </div>

              {/* Board Palette Switcher — Take Take Take Violet + Sage + Slate + Walnut */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-white/70 uppercase tracking-wider">
                  Board Palette
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BOARD_THEMES.map((t) => {
                    const active = boardTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBoardTheme(t.id)}
                        className={cn(
                          "focus-ring flex items-center gap-2.5 rounded-[14px] p-2.5 border text-left cursor-pointer transition-colors",
                          active
                            ? "border-[#6741FF] bg-[#6741FF]/20"
                            : "border-white/10 bg-black/20 hover:border-white/25"
                        )}
                      >
                        <div className="grid grid-cols-2 grid-rows-2 size-8 shrink-0 rounded-[6px] overflow-hidden">
                          <span style={{ backgroundColor: t.lightSwatch }} />
                          <span style={{ backgroundColor: t.darkSwatch }} />
                          <span style={{ backgroundColor: t.darkSwatch }} />
                          <span style={{ backgroundColor: t.lightSwatch }} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {t.shortName}
                          </div>
                          <div className="text-[10px] text-white/55 truncate">
                            {t.id === "taketake" ? "Take Take Take" : t.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function PlayPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[#180B3D] flex items-center justify-center text-white/70 text-sm font-semibold">
          Setting up board…
        </div>
      }
    >
      <BotArenaInner />
    </React.Suspense>
  );
}
