"use client";
import { useRef, useState, useEffect, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  CaretLeft,
  CaretRight,
  ArrowsClockwise,
  Medal,
  ArrowCounterClockwise,
  Play,
  Pause,
  Info,
  Copy,
  Check,
  Sparkle,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useReview } from "@/engine/client";
import { cachedReview } from "@/engine/cache";
import {
  estimateGameRating,
  classifyMovePhase,
  type FullGameReview,
  type AnalyzedMove,
} from "@/engine/reviewEngine";
import { useDesignStore, type SavedGameRecord } from "@/store/useDesignStore";
import {
  BOT_ROSTER,
  MOVE_CLASSIFICATIONS as quality,
  type MoveClassification,
} from "@/lib/tokens";
import { TempoBoard, type BoardArrow } from "@/components/chess/TempoBoard";
import { BotAvatar, type BotMood } from "@/components/chess/BotAvatar";
import { detectPinArrows } from "@/engine/chessEngine";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { soundEngine } from "@/lib/sound";
import { Sheet } from "@/components/ui/Sheet";
import { ClassificationIcon } from "@/components/ui/ClassificationIcon";
import { useEngineStatus } from "@/engine/engineStatus";

const classes = Object.keys(quality) as MoveClassification[];
const negative = ["mistake", "blunder", "miss", "inaccuracy"];
function label(m: AnalyzedMove) {
  return m.moveNumber + (m.color === "w" ? ". " : "… ") + m.san;
}
function formatEval(pawns: number): string {
  if (Math.abs(pawns) >= 80) return pawns > 0 ? "+M" : "-M";
  if (Math.abs(pawns) < 0.05) return "0.0";
  return (pawns > 0 ? "+" : "") + pawns.toFixed(1);
}

function decisionAccuracy(list: AnalyzedMove[]): number | null {
  if (!list.length) return null;
  const points = list.map((move) =>
    Math.max(
      0,
      Math.min(100, 103.1668 * Math.exp(-0.04354 * move.winProbLoss) - 3.1669),
    ),
  );
  const mean = points.reduce((sum, value) => sum + value, 0) / points.length;
  return Number(Math.max(18, Math.min(99.5, mean)).toFixed(1));
}

export function Timeline({
  review,
  ply,
  select,
}: {
  review: FullGameReview;
  ply: number;
  select: (ply: number) => void;
}) {
  const total = Math.max(1, review.moves.length);
  const points = review.evalSeries.map((v, i) => {
    const clamped = Math.max(-10, Math.min(10, v));
    return {
      x: (200 * i) / total,
      y: 36 - 31 * Math.tanh(clamped / 3.8),
      val: v,
    };
  });

  const linePath = points
    .map(
      (pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`,
    )
    .join(" ");
  const whiteAreaPath = `${linePath} L200 72 L0 72 Z`;
  const safePly = Math.max(0, Math.min(ply, review.moves.length));
  const activeMove = safePly > 0 ? review.moves[safePly - 1] : undefined;
  const activePt = points[Math.min(safePly, points.length - 1)] ?? points[0];
  const reduced = useEffectiveReducedMotion();

  return (
    <div className="timeline-card">
      <div className="timeline">
        <span
          className={
            "timeline-eval-pill " +
            (activePt.val > 0.35
              ? "eval-white"
              : activePt.val < -0.35
                ? "eval-black"
                : "eval-even")
          }
          aria-label={`Advantage ${formatEval(activePt.val)}`}
        >
          {formatEval(activePt.val)}
        </span>
        <svg viewBox="0 0 200 72" preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width="200" height="72" fill="#1b1c22" />
          <path d={whiteAreaPath} fill="#eceef4" fillOpacity="0.92" />
          <line
            x1="0"
            y1="36"
            x2="200"
            y2="36"
            stroke="#8e91a8"
            strokeOpacity="0.45"
            strokeWidth="0.8"
            strokeDasharray="3 2"
          />
          <motion.path
            d={linePath}
            stroke="#7d63ff"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            fill="none"
            initial={{ pathLength: reduced ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4 }}
          />
        </svg>
        <motion.i
          initial={false}
          animate={{ left: `${(activePt.x / 200) * 100}%` }}
          transition={{ duration: reduced ? 0 : 0.14 }}
        />
        <motion.span
          className="timeline-dot"
          initial={false}
          animate={{
            left: `${(activePt.x / 200) * 100}%`,
            top: `${(activePt.y / 72) * 100}%`,
          }}
          transition={{ duration: reduced ? 0 : 0.14 }}
          aria-hidden="true"
        />
        <input
          aria-label="Evaluation timeline"
          aria-valuetext={activeMove ? label(activeMove) : "Start"}
          type="range"
          min={0}
          max={review.moves.length}
          value={safePly}
          onChange={(e) => select(+e.target.value)}
        />
        {review.moves.map((m) => {
          if (
            !["great", "brilliant", "mistake", "blunder", "miss"].includes(
              m.classification,
            )
          )
            return null;
          const pt = points[m.ply];
          if (!pt) return null;
          const q = quality[m.classification];
          const dotTop = Math.max(18, Math.min(82, (pt.y / 72) * 100));
          const dotLeft = Math.max(4, Math.min(96, (pt.x / 200) * 100));
          return (
            <button
              key={m.ply}
              style={{
                left: `${dotLeft}%`,
                top: `${dotTop}%`,
                color: q.inkVar,
                background: q.colorVar,
              }}
              aria-pressed={ply === m.ply}
              aria-label={q.label + " " + label(m)}
              title={`${label(m)} · ${q.label}`}
              onClick={() => select(m.ply)}
            >
              <ClassificationIcon
                classification={m.classification}
                className="size-[70%]"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function SummaryReviewPanel({
  game,
  children,
  initialPly,
  startRetry = false,
}: {
  game: SavedGameRecord;
  children?: ReactNode;
  initialPly?: number;
  startRetry?: boolean;
}) {
  const [cached, setCached] = useState<FullGameReview | null | undefined>(
    undefined,
  );
  useEffect(() => {
    let active = true;
    cachedReview(game.id)
      .catch(() => null)
      .then((v) => {
        if (active) setCached(v ?? null);
      });
    return () => {
      active = false;
    };
  }, [game.id]);
  const { review, progress, failed } = useReview(
    cached === null ? game.pgn : null,
    game.playerColor,
    cached ?? undefined,
  );
  useEffect(() => {
    if (review && !cached) void cachedReview(game.id, review).catch(() => {});
  }, [game.id, review, cached]);
  if (!review) {
    const pct =
      progress && progress.total > 0
        ? Math.min(100, Math.round((progress.done / progress.total) * 100))
        : 18;
    const isEmpty = !game.pgn.trim();
    return (
      <div className="analysis-overlay">
        <div
          className="analysis-modal"
          role="dialog"
          aria-label="Analyzing game"
        >
          <BotAvatar
            size="lg"
            bg="#2DD4BF"
            eyeColor="#0A201E"
            eyeStyle="round"
            mood={isEmpty || failed ? "surprised" : "thinking"}
          />
          <h2>
            {isEmpty
              ? "No moves to review"
              : failed
                ? "Analysis unavailable"
                : "Reviewing your match"}
          </h2>
          <p className="muted" role="status">
            {isEmpty
              ? "Play at least one move to unlock Stockfish 19 Game Review."
              : failed
                ? "Stockfish could not analyze this game. Try again from Games."
                : progress && progress.total > 0
                  ? `Stockfish 19 · Evaluating move ${progress.done} of ${progress.total}`
                  : "Starting Stockfish 19 engine…"}
          </p>
          {!isEmpty && !failed && (
            <div className="analysis-bar">
              <i style={{ width: `${pct}%` }} />
            </div>
          )}
          <div className="analysis-actions">
            <Link href="/games" className="sub">
              Back to games
            </Link>
            {children}
          </div>
        </div>
      </div>
    );
  }
  return (
    <Replay
      game={game}
      review={review}
      initialPly={initialPly}
      startRetry={startRetry}
    >
      {children}
    </Replay>
  );
}
function Replay({
  game,
  review,
  children,
  initialPly,
  startRetry,
}: {
  game: SavedGameRecord;
  review: FullGameReview;
  children?: ReactNode;
  initialPly?: number;
  startRetry: boolean;
}) {
  const s = useDesignStore(),
    reduced = useEffectiveReducedMotion();
  const { moves } = review,
    n = moves.length,
    white = game.playerColor === "w";
  const [expanded, expand] = useState(startRetry);
  const [ply, setPly] = useState(() =>
      initialPly === undefined ? n : Math.max(0, Math.min(n, initialPly)),
    ),
    [presentingPly, setPresentingPly] = useState<number | null>(null),
    [autoPlay, setAutoPlay] = useState(false),
    [flip, setFlip] = useState(false),
    [retry, setRetry] = useState(startRetry),
    [solution, setSolution] = useState<{
      after: string;
      from: Square;
      to: Square;
      san: string;
    } | null>(null),
    [feedback, setFeedback] = useState(""),
    [details, setDetails] = useState(""),
    [spot, setSpot] = useState(false),
    [fx, setFx] = useState(0),
    [bestLineStep, setBestLineStep] = useState<number | null>(null),
    [copied, setCopied] = useState<"" | "pgn" | "fen">("");
  const m = moves[ply - 1],
    mine = moves.filter((x) => x.color === game.playerColor);
  const bookMoveCount = moves.filter(
    (move) => move.classification === "book",
  ).length;
  const estimateNote =
    bookMoveCount === moves.length
      ? `${bookMoveCount} book moves. Play a longer game for an estimate.`
      : "Play 8 non-book moves for a useful accuracy and game rating estimate.";
  const whiteDecisions = moves.filter(
      (move) => move.color === "w" && move.classification !== "book",
    ),
    blackDecisions = moves.filter(
      (move) => move.color === "b" && move.classification !== "book",
    ),
    myDecisions = game.playerColor === "w" ? whiteDecisions : blackDecisions,
    whiteAccuracy = decisionAccuracy(whiteDecisions),
    blackAccuracy = decisionAccuracy(blackDecisions),
    myAccuracy = decisionAccuracy(myDecisions),
    whiteCanEstimate = whiteDecisions.length >= 8,
    blackCanEstimate = blackDecisions.length >= 8,
    canEstimate = myDecisions.length >= 8;
  const error = mine.find(
    (x) => negative.includes(x.classification) && x.bestMoveSan,
  );
  const highlight =
    error ??
    mine.find((x) => ["brilliant", "great"].includes(x.classification)) ??
    mine.at(-1);
  const setLesson = s.setLesson;
  useEffect(() => {
    if (
      highlight &&
      game.lesson !== label(highlight) + " · " + highlight.coachNote
    )
      setLesson(game.id, label(highlight) + " · " + highlight.coachNote);
  }, [highlight, game.lesson, game.id, setLesson]);
  const replayTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(replayTimer.current), []);
  useEffect(() => {
    if (!autoPlay) return;
    if (ply >= n) {
      setAutoPlay(false);
      return;
    }
    const id = window.setTimeout(
      () => {
        const nextPly = Math.min(n, ply + 1);
        const nextMove = moves[nextPly - 1];
        setPresentingPly(nextPly);
        replayTimer.current = window.setTimeout(
          () => {
            setPly(nextPly);
            setPresentingPly(null);
            setFx((k) => k + 1);
            if (nextMove) {
              const featured =
                nextMove.classification === "brilliant" ||
                nextMove.classification === "great" ||
                nextMove.san.endsWith("#");
              setSpot(featured && s.celebrations);
              soundEngine.play(
                featured && s.celebrations
                  ? "brilliant"
                  : nextMove.san.includes("x")
                    ? "capture"
                    : "move",
              );
              if (nextPly >= n || negative.includes(nextMove.classification))
                setAutoPlay(false);
            }
          },
          reduced ? 0 : 180,
        );
      },
      reduced ? 850 : 1200,
    );
    return () => {
      window.clearTimeout(id);
      clearTimeout(replayTimer.current);
    };
  }, [autoPlay, ply, n, moves, reduced, s.celebrations]);
  function toggleWalkthrough() {
    if (autoPlay) {
      setAutoPlay(false);
      if (presentingPly !== null) {
        clearTimeout(replayTimer.current);
        setPly(presentingPly);
        setPresentingPly(null);
      }
      return;
    }
    select(ply >= n ? 0 : ply);
    setAutoPlay(true);
  }
  const whitePhases = {
    opening: decisionAccuracy(
      whiteDecisions.filter((move) => classifyMovePhase(move) === "opening"),
    ),
    middlegame: decisionAccuracy(
      whiteDecisions.filter((move) => classifyMovePhase(move) === "middlegame"),
    ),
    endgame: decisionAccuracy(
      whiteDecisions.filter((move) => classifyMovePhase(move) === "endgame"),
    ),
  };
  const blackPhases = {
    opening: decisionAccuracy(
      blackDecisions.filter((move) => classifyMovePhase(move) === "opening"),
    ),
    middlegame: decisionAccuracy(
      blackDecisions.filter((move) => classifyMovePhase(move) === "middlegame"),
    ),
    endgame: decisionAccuracy(
      blackDecisions.filter((move) => classifyMovePhase(move) === "endgame"),
    ),
  };
  const counts = white ? review.whiteCounts : review.blackCounts;
  const orientation = flip ? (white ? "b" : "w") : game.playerColor;
  useEffect(() => {
    if (retry || expanded) window.scrollTo(0, 0);
  }, [expanded, retry]);
  const bestLinePreview = useMemo(() => {
    if (bestLineStep === null || !m?.bestLineSan?.length) return null;
    const c = new Chess(m.fenBefore);
    let lastPv: { from: Square; to: Square; san: string } | null = null;
    let nextArrow: { from: Square; to: Square } | null = null;
    const limit = Math.min(bestLineStep, m.bestLineSan.length);
    for (let i = 0; i < limit; i++) {
      try {
        const applied = c.move(m.bestLineSan[i]);
        if (!applied) break;
        lastPv = { from: applied.from, to: applied.to, san: applied.san };
      } catch {
        break;
      }
    }
    // Compute arrow for the next move in the PV (or the just-played move)
    if (limit < m.bestLineSan.length) {
      const probe = new Chess(c.fen());
      try {
        const upcoming = probe.move(m.bestLineSan[limit]);
        if (upcoming) nextArrow = { from: upcoming.from, to: upcoming.to };
      } catch {
        // ignore
      }
    } else if (lastPv) {
      nextArrow = { from: lastPv.from, to: lastPv.to };
    }
    return { fen: c.fen(), lastMove: lastPv, arrow: nextArrow };
  }, [bestLineStep, m]);

  function startBestLine() {
    if (!m?.bestLineSan?.length) return;
    setAutoPlay(false);
    setRetry(false);
    setSolution(null);
    setBestLineStep(0);
    soundEngine.play("click");
    clearTimeout(replayTimer.current);
    replayTimer.current = window.setTimeout(() => {
      setBestLineStep(1);
      soundEngine.play(m.bestLineSan?.[0]?.includes("x") ? "capture" : "move");
    }, 240);
  }

  const boardPly = presentingPly ?? ply;
  const boardMove = moves[boardPly - 1];
  const suggestion = Boolean(
    m && negative.includes(m.classification) && m.bestMoveFrom && m.bestMoveTo,
  );

  const tacticalArrows = useMemo<BoardArrow[]>(() => {
    if (bestLinePreview?.arrow) {
      return [
        {
          from: bestLinePreview.arrow.from,
          to: bestLinePreview.arrow.to,
          color: "rgba(255, 255, 255, 0.88)",
          icon: "bolt",
        },
      ];
    }
    if (retry && feedback.startsWith("Try again") && suggestion && m) {
      return [
        {
          from: m.bestMoveFrom!,
          to: m.bestMoveTo!,
          color: "rgba(255, 255, 255, 0.88)",
          icon: "bolt",
        },
      ];
    }
    if (!retry && boardMove) {
      const out: BoardArrow[] = [];
      if (
        negative.includes(boardMove.classification) &&
        boardMove.bestMoveFrom &&
        boardMove.bestMoveTo
      ) {
        out.push({
          from: boardMove.bestMoveFrom,
          to: boardMove.bestMoveTo,
          color: "rgba(255, 255, 255, 0.86)",
          icon: "bolt",
        });
      }
      const pins = detectPinArrows(
        boardMove.fenAfter,
        boardMove.color,
        boardMove.to,
      );
      for (const pin of pins.slice(0, 1)) {
        out.push({
          from: pin.from,
          to: pin.to,
          color: "rgba(142, 123, 255, 0.78)",
          icon: "pin",
        });
      }
      return out;
    }
    return [];
  }, [bestLinePreview, retry, feedback, suggestion, m, boardMove]);

  const moveBanner = useMemo(() => {
    if (!boardMove || retry || bestLinePreview) return undefined;
    if (boardMove.san.endsWith("#")) return "CHECKMATE!";
    switch (boardMove.classification) {
      case "brilliant":
        return boardMove.san.startsWith("Q") ? "QUEEN SACRIFICE!" : "BRILLIANT";
      case "great":
        return "GREAT!";
      case "best":
        return "BEST";
      case "blunder":
        return "BLUNDER";
      case "miss":
        return "MISSED WIN";
      case "mistake":
        return "MISTAKE";
      default:
        return undefined;
    }
  }, [boardMove, retry, bestLinePreview]);

  const coachMood: BotMood = useMemo(() => {
    if (retry && solution) return "happy";
    if (!m) return "idle";
    if (
      m.classification === "brilliant" ||
      m.classification === "great" ||
      m.classification === "best"
    )
      return "happy";
    if (
      m.classification === "blunder" ||
      m.classification === "miss" ||
      m.classification === "mistake"
    )
      return "surprised";
    return "idle";
  }, [m, retry, solution]);
  const numberedBestLine = useMemo(() => {
    if (!m?.bestLineSan?.length) return [];
    const c = new Chess(m.fenBefore);
    return m.bestLineSan.flatMap((san) => {
      const color = c.turn();
      const fullMove = Number(c.fen().split(" ")[5] ?? 1);
      try {
        const applied = c.move(san);
        if (!applied) return [];
        return [
          {
            san: applied.san,
            label:
              color === "w"
                ? `${fullMove}. ${applied.san}`
                : `${fullMove}… ${applied.san}`,
          },
        ];
      } catch {
        return [];
      }
    });
  }, [m]);

  const fen = bestLinePreview
    ? bestLinePreview.fen
    : retry
      ? (solution?.after ?? m?.fenBefore ?? new Chess().fen())
      : (boardMove?.fenAfter ?? new Chess().fen());
  const result =
    game.result === "win"
      ? "You won"
      : game.result === "loss"
        ? game.opponentName && game.opponentName !== "Guest"
          ? game.opponentName + " won"
          : (game.playerColor === "w" ? "Black" : "White") + " won"
        : "Draw";
  const kings = useMemo(() => {
    if (ply !== n || retry || bestLinePreview || game.result === "draw")
      return null;
    const board = new Chess(fen).board().flat();
    const winner = game.result === "win" ? game.playerColor : white ? "b" : "w";
    return {
      winnerKingSquare:
        board.find((p) => p?.type === "k" && p.color === winner)?.square ??
        null,
      loserKingSquare:
        board.find((p) => p?.type === "k" && p.color !== winner)?.square ??
        null,
    };
  }, [game, fen, n, ply, retry, white, bestLinePreview]);
  function select(next: number, celebrate = false) {
    setAutoPlay(false);
    expand(true);
    clearTimeout(replayTimer.current);
    setPresentingPly(null);
    setRetry(false);
    setBestLineStep(null);
    setSolution(null);
    setFeedback("");
    setPly(next);
    setFx((k) => k + 1);
    const selected = moves[next - 1];
    const special =
      !!selected &&
      (selected.classification === "brilliant" ||
        selected.classification === "great" ||
        selected.san.endsWith("#"));
    setSpot(celebrate && special && s.celebrations);
    if (celebrate)
      soundEngine.play(
        special && s.celebrations
          ? "brilliant"
          : selected?.san.includes("x")
            ? "capture"
            : "move",
      );
  }
  useEffect(() => {
    if (!spot) return;
    const t = setTimeout(() => setSpot(false), reduced ? 1000 : 1650);
    return () => clearTimeout(t);
  }, [spot, fx, reduced]);
  function jump(c: MoveClassification, side: "w" | "b" = game.playerColor) {
    const matches = moves.filter(
      (x) => x.color === side && x.classification === c,
    );
    const next = matches.find((x) => x.ply > ply) ?? matches[0];
    if (next) {
      select(next.ply, true);
      document
        .querySelector(".review-board")
        ?.scrollIntoView({ block: "start" });
      document.querySelector(".review .match-panel")?.scrollTo(0, 0);
    }
  }
  function tryMove(from: Square, to: Square, promotion?: string) {
    if (!m) return;
    const choice = new Chess(fen).move({
      from,
      to,
      promotion: promotion ?? "q",
    });
    if (!choice) return;
    const correct = choice.san === m.bestMoveSan || choice.san.endsWith("#");
    if (correct) {
      setSolution(choice);
      setFx((k) => k + 1);
    }
    setFeedback(
      correct
        ? "Correct! " + choice.san + " improves the position."
        : "Try again. Look for " + m.bestMoveSan + ".",
    );
    soundEngine.play(correct ? "best" : "click");
  }
  const explanation = m ? quality[m.classification] : null;
  const target = m?.color === game.playerColor && suggestion ? m : error;
  const engineStatus = useEngineStatus();
  const keyMoments = useMemo(
    () =>
      review.moves
        .filter((mv) =>
          ["brilliant", "great", "blunder", "miss", "mistake"].includes(
            mv.classification,
          ),
        )
        .slice(0, 6),
    [review.moves],
  );
  const opponentElo = game.botId
    ? BOT_ROSTER.find((b) => b.id === game.botId)?.elo
    : undefined;
  const estRating =
    canEstimate && myAccuracy !== null
      ? estimateGameRating({
          accuracy: myAccuracy,
          counts,
          moveCount: myDecisions.length,
          opponentElo,
          result: game.result,
        })
      : null;
  return (
    <div
      className={"match review" + (expanded ? " replaying" : "")}
      style={{ overflowAnchor: "none" }}
    >
      <header className="match-head">
        <Link className="icon" aria-label="Back to games" href="/games">
          <ArrowLeft />
        </Link>
        <div>
          <strong>{result}</strong>
          <small>
            {game.termination.toLowerCase() === result.toLowerCase()
              ? "vs " + game.opponentName
              : game.termination}
          </small>
        </div>
        <button
          className="icon"
          aria-label="Flip board"
          onClick={() => setFlip(!flip)}
        >
          <ArrowsClockwise />
        </button>
      </header>
      <main className="match-body">
        <section className="review-board">
          <div className="board-frame relative">
            <TempoBoard
              fen={fen}
              orientation={orientation}
              interactive={retry && !solution}
              allowedColor={game.playerColor}
              showLegalDots={s.showLegalDots}
              onMove={tryMove}
              endgameBadges={kings}
              lastMove={
                bestLinePreview
                  ? bestLinePreview.lastMove
                  : retry
                    ? solution
                    : boardMove
              }
              moveBadge={
                solution
                  ? {
                      square: solution.to,
                      classification: "best",
                      fxKey: fx,
                      banner: "BEST!",
                    }
                  : !retry && !bestLinePreview && boardMove
                    ? {
                        square: boardMove.to,
                        classification: boardMove.classification,
                        fxKey: boardPly,
                        banner: moveBanner,
                        spotlight: Boolean(
                          moveBanner &&
                          (boardMove.classification === "brilliant" ||
                            boardMove.san.endsWith("#")),
                        ),
                      }
                    : null
              }
              arrows={tacticalArrows}
            />
            {spot && m && (
              <div
                className={"spotlight " + (reduced ? "static-spot" : "")}
                key={fx}
              >
                {[m.from, m.to].map((square) => {
                  const file = square.charCodeAt(0) - 97,
                    rank = +square[1] - 1;
                  return (
                    <i
                      key={square}
                      style={{
                        left:
                          (orientation === "w" ? file : 7 - file) * 12.5 + "%",
                        top:
                          (orientation === "w" ? 7 - rank : rank) * 12.5 + "%",
                      }}
                    />
                  );
                })}
                <b>
                  <Medal weight="fill" />
                  {m.san.endsWith("#")
                    ? "Checkmate"
                    : m.classification === "brilliant"
                      ? "Brilliant sacrifice"
                      : "Great move"}
                </b>
              </div>
            )}
          </div>
          <div className="transport">
            <strong aria-live="polite">
              {retry
                ? (solution?.san ?? "Find a better move")
                : m
                  ? label(m)
                  : "Starting position"}
            </strong>
            <button
              aria-label="Previous move"
              className="icon"
              disabled={!ply}
              onClick={() => {
                setAutoPlay(false);
                select(ply - 1);
              }}
            >
              <CaretLeft />
            </button>
            <button
              className="icon"
              aria-label={
                autoPlay
                  ? "Pause walkthrough"
                  : ply >= n || !ply
                    ? "Play walkthrough from start"
                    : "Resume walkthrough"
              }
              disabled={!n}
              onClick={toggleWalkthrough}
            >
              {autoPlay ? <Pause weight="fill" /> : <Play weight="fill" />}
            </button>
            <button
              aria-label="Next move"
              className="icon"
              disabled={ply === n}
              onClick={() => {
                setAutoPlay(false);
                select(ply + 1, true);
              }}
            >
              <CaretRight />
            </button>
          </div>
        </section>
        <aside className="match-panel">
          <div className="review-summary">
            <div className="line">
              <h2>Game review</h2>
              <div className="flex items-center gap-1.5">
                <button
                  className="icon"
                  title="Replay from start"
                  aria-label="Replay from start"
                  onClick={() => {
                    select(0);
                    setAutoPlay(true);
                  }}
                >
                  <ArrowCounterClockwise />
                </button>
                <button
                  className="icon"
                  title="Move guide"
                  onClick={() => setDetails("Move guide")}
                  aria-label="Move guide"
                >
                  <Info />
                </button>
              </div>
            </div>
            <Timeline review={review} ply={ply} select={select} />
            <div className="accuracy-compare">
              <div
                className={white ? "acc-pill is-you" : "acc-pill"}
                aria-label={
                  whiteCanEstimate
                    ? `White accuracy ${whiteAccuracy}%`
                    : "White accuracy not estimated yet"
                }
              >
                <small>{white ? "You (White)" : "White"}</small>
                <strong>
                  {whiteCanEstimate ? `${whiteAccuracy}%` : "More moves needed"}
                </strong>
              </div>
              <div className="acc-est">
                <small>Game rating</small>
                <strong>
                  {estRating
                    ? `~${estRating}`
                    : canEstimate
                      ? "—"
                      : "Estimate after 8 decisions"}
                </strong>
              </div>
              <div
                className={!white ? "acc-pill is-you" : "acc-pill"}
                aria-label={
                  blackCanEstimate
                    ? `Black accuracy ${blackAccuracy}%`
                    : "Black accuracy not estimated yet"
                }
              >
                <small>{!white ? "You (Black)" : "Black"}</small>
                <strong>
                  {blackCanEstimate ? `${blackAccuracy}%` : "More moves needed"}
                </strong>
              </div>
            </div>
            {whiteDecisions.length + blackDecisions.length === 0 && (
              <p className="review-estimate-note">{estimateNote}</p>
            )}
            {keyMoments.length > 0 && (
              <div className="key-moments" aria-label="Key moments">
                {keyMoments.map((km) => {
                  const q = quality[km.classification];
                  return (
                    <button
                      key={km.ply}
                      type="button"
                      aria-pressed={ply === km.ply}
                      onClick={() => select(km.ply, true)}
                    >
                      <span
                        className="km-dot"
                        style={{ background: q.colorVar, color: q.inkVar }}
                      >
                        <ClassificationIcon
                          classification={km.classification}
                          className="size-[70%]"
                        />
                      </span>
                      {label(km)}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="coach-card" aria-live="polite">
              <BotAvatar
                size="md"
                bg="#2DD4BF"
                eyeColor="#0A201E"
                eyeStyle="round"
                mood={coachMood}
              />
              <div className="coach-speech">
                <div className="coach-speech-head">
                  {m && explanation && !retry ? (
                    <>
                      <span
                        className="coach-badge-dot"
                        style={{
                          background: explanation.colorVar,
                          color: explanation.inkVar,
                        }}
                      >
                        <ClassificationIcon
                          classification={m.classification}
                          className="size-[70%]"
                        />
                      </span>
                      <strong>
                        {label(m)} · {explanation.label}
                      </strong>
                    </>
                  ) : (
                    <strong>
                      {retry ? "Find the best move" : review.openingName}
                    </strong>
                  )}
                </div>
                <p>
                  {retry
                    ? feedback ||
                      `Find the stronger move for ${white ? "White" : "Black"}.`
                    : !m && whiteDecisions.length + blackDecisions.length === 0
                      ? estimateNote
                      : m && explanation
                        ? m.coachNote
                        : "Press Play or scrub the timeline to walk through every move."}
                </p>

                {/* Inline Show Best & Retry controls right inside the Coach card (no scrolling!) */}
                {bestLineStep !== null && m?.bestLineSan?.length ? (
                  <div className="coach-inline-actions">
                    <div className="key-moments">
                      {numberedBestLine.map((lineMove, idx) => (
                        <button
                          key={`${lineMove.san}-${idx}`}
                          type="button"
                          aria-pressed={bestLineStep === idx + 1}
                          onClick={() => {
                            setBestLineStep(idx + 1);
                            soundEngine.play(
                              lineMove.san.includes("x") ? "capture" : "move",
                            );
                          }}
                        >
                          {lineMove.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => setBestLineStep(null)}
                    >
                      Back to game
                    </button>
                  </div>
                ) : (
                  <div className="coach-inline-actions">
                    {m &&
                      negative.includes(m.classification) &&
                      m.bestLineSan &&
                      m.bestLineSan.length > 0 &&
                      !retry && (
                        <button
                          type="button"
                          className="coach-btn-best"
                          onClick={startBestLine}
                        >
                          <Sparkle weight="fill" />
                          Show best (
                          {numberedBestLine[0]?.label ?? m.bestMoveSan})
                        </button>
                      )}
                    {target && (
                      <button
                        type="button"
                        className="coach-btn-retry"
                        onClick={() => {
                          select(target.ply);
                          setRetry(!retry);
                        }}
                      >
                        <ArrowCounterClockwise />
                        {retry ? "Exit retry" : "Retry " + label(target)}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            {m &&
              m.color === game.playerColor &&
              counts[m.classification] > 1 && (
                <button
                  className="quiet"
                  onClick={() => jump(m.classification)}
                >
                  Next {quality[m.classification].label.toLowerCase()} move{" "}
                  <ArrowRight />
                </button>
              )}
            <div className="review-actions">{children}</div>
          </div>
          <div className="review-stats">
            <div className="compare-head">
              <strong>
                {white ? s.displayName || "You" : game.opponentName}
              </strong>
              <span>Move comparison</span>
              <strong>
                {!white ? s.displayName || "You" : game.opponentName}
              </strong>
            </div>
            <div
              className="compare-table"
              role="table"
              aria-label="Move quality comparison"
            >
              {classes.map((c) => {
                const wc = review.whiteCounts[c];
                const bc = review.blackCounts[c];
                return (
                  <div key={c} className="compare-row" role="row">
                    <button
                      type="button"
                      className="compare-num"
                      disabled={!wc}
                      aria-label={`White ${quality[c].label} moves: ${wc}`}
                      onClick={() => jump(c, "w")}
                    >
                      {wc}
                    </button>
                    <span className="compare-label">
                      <b
                        style={{
                          background: quality[c].colorVar,
                          color: quality[c].inkVar,
                        }}
                      >
                        <ClassificationIcon
                          classification={c}
                          className="size-[68%]"
                        />
                      </b>
                      {quality[c].label}
                    </span>
                    <button
                      type="button"
                      className="compare-num"
                      disabled={!bc}
                      aria-label={`Black ${quality[c].label} moves: ${bc}`}
                      onClick={() => jump(c, "b")}
                    >
                      {bc}
                    </button>
                  </div>
                );
              })}
            </div>
            {whiteCanEstimate || blackCanEstimate ? (
              <div className="phase-compare">
                <div className="compare-head">
                  <strong>
                    {whiteCanEstimate ? `${whiteAccuracy}%` : "—"}
                  </strong>
                  <span>Game phases</span>
                  <strong>
                    {blackCanEstimate ? `${blackAccuracy}%` : "—"}
                  </strong>
                </div>
                {(["opening", "middlegame", "endgame"] as const).map(
                  (phaseKey) => {
                    const wv = whitePhases[phaseKey];
                    const bv = blackPhases[phaseKey];
                    return (
                      <div key={phaseKey} className="phase-compare-row">
                        <b>{wv === null ? "—" : `${wv}%`}</b>
                        <span>{phaseKey}</span>
                        <b>{bv === null ? "—" : `${bv}%`}</b>
                      </div>
                    );
                  },
                )}
              </div>
            ) : (
              <p className="review-estimate-note">
                Play 8 non-book moves for a full accuracy and phase breakdown.
              </p>
            )}
            <p className="muted">
              {engineStatus.stockfishLabel} · {review.openingName}
            </p>
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                className="sub flex-1"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(game.pgn || "");
                    setCopied("pgn");
                    setTimeout(() => setCopied(""), 1600);
                  } catch {
                    // ignore clipboard error
                  }
                }}
              >
                {copied === "pgn" ? <Check /> : <Copy />}
                {copied === "pgn" ? "PGN copied" : "Copy PGN"}
              </button>
              <button
                type="button"
                className="sub flex-1"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(fen);
                    setCopied("fen");
                    setTimeout(() => setCopied(""), 1600);
                  } catch {
                    // ignore clipboard error
                  }
                }}
              >
                {copied === "fen" ? <Check /> : <Copy />}
                {copied === "fen" ? "FEN copied" : "Copy FEN"}
              </button>
            </div>
            {mine.length > 0 && (
              <div className="medals">
                {review.medals.map((medal) => (
                  <button
                    key={medal.id}
                    onClick={() => setDetails(medal.title)}
                  >
                    <Medal weight="fill" size={29} />
                    {medal.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
      {details && (
        <Sheet title={details} close={() => setDetails("")}>
          {details === "Move guide"
            ? classes.map((c) => (
                <button
                  className="definition"
                  key={c}
                  aria-disabled={!counts[c]}
                  onClick={() => {
                    if (counts[c]) {
                      jump(c);
                      setDetails("");
                    }
                  }}
                >
                  <b
                    className="summary-badge"
                    style={{
                      background: quality[c].colorVar,
                      color: quality[c].inkVar,
                    }}
                  >
                    <ClassificationIcon
                      classification={c}
                      className="size-[68%]"
                    />
                  </b>
                  <span>
                    {quality[c].label}
                    <small>{quality[c].coachLine}</small>
                  </span>
                  {counts[c]}
                  {counts[c] > 0 && <ArrowRight />}
                </button>
              ))
            : review.medals
                .filter((a) => a.title === details)
                .map((a) => (
                  <div key={a.id} className="award">
                    <Medal size={72} weight="fill" />
                    <p>{a.subtitle}</p>
                    <button
                      className="primary"
                      onClick={() => {
                        if (a.id === "sharp" || a.id === "brilliant")
                          jump(a.id === "sharp" ? "great" : "brilliant");
                        else select(mine.at(-1)?.ply ?? n, true);
                        setDetails("");
                      }}
                    >
                      Show move
                    </button>
                  </div>
                ))}
        </Sheet>
      )}
    </div>
  );
}
