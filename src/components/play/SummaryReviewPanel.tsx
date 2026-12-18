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
import { cachedReview, REVIEW_CACHE_VERSION } from "@/engine/cache";
import { REVIEW_DEPTH } from "@/engine/stockfishBridge";
import { apiUrl } from "@/lib/api";
import {
  buildFullReview,
  estimateGameRating,
  canRetry,
  findLesson,
  MIN_DECISIONS,
  negative,
  resolveRetryMove,
  retryVerdict,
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

const classes = Object.keys(quality) as MoveClassification[];
function label(m: AnalyzedMove) {
  return m.moveNumber + (m.color === "w" ? ". " : "… ") + m.san;
}
function formatEval(pawns: number): string {
  if (Math.abs(pawns) >= 80) return pawns > 0 ? "+M" : "-M";
  if (Math.abs(pawns) < 0.05) return "0.0";
  return (pawns > 0 ? "+" : "") + pawns.toFixed(1);
}

export function Timeline({
  review,
  ply,
  select,
}: {
  review: FullGameReview | null;
  ply: number;
  select: (ply: number) => void;
}) {
  const moves = review?.moves ?? [];
  const rawSeries = review?.evalSeries?.length ? review.evalSeries : [0, 0];
  const series =
    rawSeries.length === 1 ? [rawSeries[0], rawSeries[0]] : rawSeries;
  const total = Math.max(1, series.length - 1);
  const points = series.map((v, i) => {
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
  const safePly = Math.max(0, Math.min(ply, moves.length));
  const activeMove = safePly > 0 ? moves[safePly - 1] : undefined;
  const activePt =
    points[Math.min(moves.length ? safePly : 0, points.length - 1)] ??
    points[0];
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
          <path
            d={linePath}
            stroke="#7d63ff"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            fill="none"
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
          max={moves.length}
          value={safePly}
          disabled={!moves.length}
          onChange={(e) => select(+e.target.value)}
        />
        {moves.map((m) => {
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
export interface SharedReviewContext {
  code: string;
  seatToken: string;
  matchId: string;
}

function resolveSharedContext(
  game: SavedGameRecord,
  explicit?: SharedReviewContext,
): SharedReviewContext | null {
  if (explicit?.code && explicit.seatToken && explicit.matchId) return explicit;
  if (game.mode !== "friend" || !game.roomCode) return null;
  try {
    const token = localStorage.getItem("tempo-room-token-" + game.roomCode);
    if (!token) return null;
    const matchId = game.id.startsWith("friend-")
      ? game.id.slice("friend-".length)
      : "";
    if (!matchId) return null;
    return { code: game.roomCode, seatToken: token, matchId };
  } catch {
    return null;
  }
}

export function SummaryReviewPanel({
  game,
  children,
  retryPly,
  roomContext,
}: {
  game: SavedGameRecord;
  children?: ReactNode;
  retryPly?: number;
  roomContext?: SharedReviewContext;
}) {
  const [cached, setCached] = useState<FullGameReview | null | undefined>(
    undefined,
  );
  const explicitCode = roomContext?.code;
  const explicitToken = roomContext?.seatToken;
  const explicitMatchId = roomContext?.matchId;
  const shared = useMemo(
    () =>
      resolveSharedContext(
        {
          id: game.id,
          mode: game.mode,
          roomCode: game.roomCode,
        } as SavedGameRecord,
        explicitCode && explicitToken && explicitMatchId
          ? {
              code: explicitCode,
              seatToken: explicitToken,
              matchId: explicitMatchId,
            }
          : undefined,
      ),
    [
      game.id,
      game.mode,
      game.roomCode,
      explicitCode,
      explicitToken,
      explicitMatchId,
    ],
  );
  const syncedRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    setCached(undefined);

    async function load() {
      const local = await cachedReview(game.id).catch(() => undefined);
      if (!active) return;
      if (local) {
        setCached(buildFullReview(local.moves, game.playerColor));
        return;
      }
      if (shared && game.pgn.trim()) {
        try {
          const url = apiUrl(
            `/api/rooms/${encodeURIComponent(shared.code)}/review?matchId=${encodeURIComponent(shared.matchId)}&version=${encodeURIComponent(REVIEW_CACHE_VERSION)}`,
          );
          const res = await fetch(url, {
            cache: "no-store",
            signal: abort.signal,
            headers: { Authorization: "Bearer " + shared.seatToken },
          });
          if (res.ok) {
            const data = (await res.json()) as {
              review?: { pgn?: string; moves?: AnalyzedMove[] } | null;
            };
            const stored = data?.review;
            if (
              active &&
              stored?.moves &&
              stored.pgn?.trim() === game.pgn.trim()
            ) {
              const normalized = buildFullReview(
                stored.moves,
                game.playerColor,
              );
              syncedRef.current = `${shared.matchId}:${REVIEW_CACHE_VERSION}`;
              setCached(normalized);
              void cachedReview(game.id, normalized).catch(() => {});
              return;
            }
          }
        } catch {
          // Offline or server doesn't have a stored review yet; compute locally.
        }
      }
      if (active) setCached(null);
    }

    void load();
    return () => {
      active = false;
      abort.abort();
    };
  }, [game.id, game.pgn, game.playerColor, shared]);

  const { review, progress, failed } = useReview(
    cached === null ? game.pgn : null,
    game.playerColor,
    cached ?? undefined,
  );

  useEffect(() => {
    if (!review || cached) return;
    void cachedReview(game.id, review).catch(() => {});
    if (!shared || !game.pgn.trim()) return;
    const syncKey = `${shared.matchId}:${REVIEW_CACHE_VERSION}`;
    if (syncedRef.current === syncKey) return;
    syncedRef.current = syncKey;

    let active = true;
    void fetch(
      apiUrl(`/api/rooms/${encodeURIComponent(shared.code)}/review`),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + shared.seatToken,
        },
        body: JSON.stringify({
          matchId: shared.matchId,
          version: REVIEW_CACHE_VERSION,
          pgn: game.pgn,
          moves: review.moves,
        }),
      },
    )
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as {
          review?: { moves?: AnalyzedMove[] } | null;
        };
        if (active && data?.review?.moves) {
          const canonical = buildFullReview(
            data.review.moves,
            game.playerColor,
          );
          setCached(canonical);
          void cachedReview(game.id, canonical).catch(() => {});
        }
      })
      .catch(() => {
        // Local deterministic review is already identical across devices.
      });
    return () => {
      active = false;
    };
  }, [game.id, game.pgn, game.playerColor, review, cached, shared]);
  if (!review) {
    const currentProgress =
      progress && progress.total > 0 ? progress : undefined;
    const pct = currentProgress
      ? Math.min(
          100,
          Math.round((currentProgress.done / currentProgress.total) * 100),
        )
      : 0;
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
                : currentProgress
                  ? `Stockfish 19 · Analyzed ${currentProgress.done} of ${currentProgress.total} moves`
                  : "Starting Stockfish 19 engine…"}
          </p>
          {!isEmpty && !failed && currentProgress && (
            <div
              className="analysis-bar"
              role="progressbar"
              aria-label="Game analysis progress"
              aria-valuemin={0}
              aria-valuemax={currentProgress.total}
              aria-valuenow={currentProgress.done}
            >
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
    <Replay game={game} review={review} retryPly={retryPly}>
      {children}
    </Replay>
  );
}
function Replay({
  game,
  review,
  children,
  retryPly,
}: {
  game: SavedGameRecord;
  review: FullGameReview;
  children?: ReactNode;
  retryPly?: number;
}) {
  const s = useDesignStore(),
    reduced = useEffectiveReducedMotion();
  const { moves } = review,
    n = moves.length,
    white = game.playerColor === "w";
  const initialRetry = resolveRetryMove(moves, retryPly, game.playerColor);
  const [expanded, expand] = useState(Boolean(initialRetry));
  const [ply, setPly] = useState(() => (initialRetry ? initialRetry.ply : n)),
    [presentingPly, setPresentingPly] = useState<number | null>(null),
    [autoPlay, setAutoPlay] = useState(false),
    [flip, setFlip] = useState(false),
    [retry, setRetry] = useState(Boolean(initialRetry)),
    [solution, setSolution] = useState<{
      after: string;
      from: Square;
      to: Square;
      san: string;
      verdict: "best" | "good";
    } | null>(null),
    [feedback, setFeedback] = useState(""),
    [hintShown, setHintShown] = useState(false),
    [details, setDetails] = useState(""),
    [spot, setSpot] = useState(false),
    [fx, setFx] = useState(0),
    [bestLineStep, setBestLineStep] = useState<number | null>(null),
    [copied, setCopied] = useState<"" | "pgn" | "fen">("");
  const m = moves[ply - 1],
    mine = moves.filter((x) => x.color === game.playerColor);
  const whiteAccuracy = review.whiteAccuracy,
    blackAccuracy = review.blackAccuracy,
    myAccuracy = white ? whiteAccuracy : blackAccuracy,
    myDecisions = white ? review.whiteDecisions : review.blackDecisions,
    whiteCanEstimate = whiteAccuracy !== null,
    blackCanEstimate = blackAccuracy !== null,
    canEstimate = myDecisions >= MIN_DECISIONS && myAccuracy !== null;
  const lessonMove = findLesson(moves, game.playerColor);
  const error =
    lessonMove && canRetry(lessonMove, game.playerColor)
      ? lessonMove
      : undefined;
  const retryTarget = canRetry(m, game.playerColor) ? m : error;
  const lessonText = lessonMove
    ? canRetry(lessonMove, game.playerColor)
      ? lessonMove.bestMoveSan?.endsWith("#")
        ? `You played ${label(lessonMove)}. Can you find the forced mate?`
        : `You played ${label(lessonMove)}. What else could you try?`
      : `${label(lessonMove)} · ${lessonMove.coachNote}`
    : undefined;
  const setLesson = s.setLesson;
  useEffect(() => {
    const structuredRetryPly =
      lessonMove && canRetry(lessonMove, game.playerColor)
        ? lessonMove.ply
        : undefined;
    if (
      lessonMove &&
      lessonText &&
      (game.lesson !== lessonText || game.retryPly !== structuredRetryPly)
    )
      setLesson(game.id, lessonText, structuredRetryPly);
  }, [
    lessonMove,
    lessonText,
    game.lesson,
    game.retryPly,
    game.id,
    game.playerColor,
    setLesson,
  ]);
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
  const whitePhases = review.whitePhases;
  const blackPhases = review.blackPhases;
  const counts = white ? review.whiteCounts : review.blackCounts;
  const whiteDisplayName = white
    ? s.displayName || "You"
    : game.opponentName === "Imported game"
      ? "White"
      : game.opponentName;
  const blackDisplayName = !white
    ? s.displayName || "You"
    : game.opponentName === "Imported game"
      ? "Black"
      : game.opponentName;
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

  function startRetry(move: AnalyzedMove | undefined = retryTarget) {
    if (!move || !canRetry(move, game.playerColor)) return;
    setAutoPlay(false);
    clearTimeout(replayTimer.current);
    setPresentingPly(null);
    expand(true);
    setPly(move.ply);
    setRetry(true);
    setSpot(false);
    setBestLineStep(null);
    setSolution(null);
    setFeedback("");
    setHintShown(false);
  }

  function exitRetry() {
    setRetry(false);
    setSolution(null);
    setFeedback("");
    setHintShown(false);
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
    if (retry && hintShown && suggestion && m && !solution) {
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
  }, [bestLinePreview, retry, hintShown, suggestion, m, boardMove, solution]);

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
      : (boardMove?.fenAfter ?? moves[0]?.fenBefore ?? new Chess().fen());
  const result =
    game.result === "unfinished"
      ? "Game in progress"
      : game.result === "win"
        ? "You won"
        : game.result === "loss"
          ? game.mode !== "import" &&
            game.opponentName &&
            game.opponentName !== "Guest"
            ? game.opponentName + " won"
            : (game.playerColor === "w" ? "Black" : "White") + " won"
          : "Draw";
  const kings = useMemo(() => {
    if (
      game.result === "unfinished" ||
      ply !== n ||
      retry ||
      bestLinePreview ||
      game.result === "draw"
    )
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
    setHintShown(false);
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
    const verdict = retryVerdict(m, choice.san);
    if (verdict) {
      setSolution({ ...choice, verdict });
      setFx((k) => k + 1);
      setHintShown(false);
    }
    setFeedback(
      choice.san.endsWith("#")
        ? "Checkmate! You found the winning finish."
        : verdict === "best"
          ? "Best move. You found the engine’s top choice."
          : verdict === "good"
            ? "Good alternative. This keeps the position strong."
            : "Not quite. Try another move, or ask for a hint.",
    );
    soundEngine.play(verdict ? "best" : "click");
  }
  const explanation = m ? quality[m.classification] : null;
  const opponentElo = game.botId
    ? BOT_ROSTER.find((b) => b.id === game.botId)?.elo
    : undefined;
  const whiteResult =
    game.result === "unfinished"
      ? null
      : game.result === "draw"
        ? "draw"
        : (game.result === "win") === white
          ? "win"
          : "loss";
  const blackResult =
    whiteResult === null
      ? null
      : whiteResult === "draw"
        ? "draw"
        : whiteResult === "win"
          ? "loss"
          : "win";
  const showDualRatings = game.mode !== "bot";
  const whiteEstRating =
    showDualRatings &&
    whiteResult !== null &&
    whiteCanEstimate &&
    whiteAccuracy !== null
      ? estimateGameRating({
          accuracy: whiteAccuracy,
          counts: review.whiteCounts,
          moveCount: review.whiteDecisions,
          result: whiteResult,
        })
      : null;
  const blackEstRating =
    showDualRatings &&
    blackResult !== null &&
    blackCanEstimate &&
    blackAccuracy !== null
      ? estimateGameRating({
          accuracy: blackAccuracy,
          counts: review.blackCounts,
          moveCount: review.blackDecisions,
          result: blackResult,
        })
      : null;
  const estRating =
    !showDualRatings &&
    game.result !== "unfinished" &&
    canEstimate &&
    myAccuracy !== null
      ? estimateGameRating({
          accuracy: myAccuracy,
          counts,
          moveCount: myDecisions,
          opponentElo,
          result: game.result,
        })
      : null;
  return (
    <div
      className={
        "match review" +
        (expanded ? " replaying" : "") +
        (retry ? " retrying" : "")
      }
      style={{ overflowAnchor: "none" }}
    >
      <header className="match-head">
        <Link className="icon" aria-label="Back to games" href="/games">
          <ArrowLeft />
        </Link>
        <div>
          <strong>{result}</strong>
          <small>
            {game.result === "unfinished"
              ? game.termination
              : game.termination.toLowerCase() === result.toLowerCase()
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
                      classification:
                        solution.verdict === "best" ? "best" : "good",
                      fxKey: fx,
                      banner: solution.verdict === "best" ? "BEST!" : "GOOD!",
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
          {!retry && (
            <div className="transport">
              <strong aria-live="polite">
                {m ? label(m) : "Starting position"}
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
          )}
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
            {!retry && <Timeline review={review} ply={ply} select={select} />}
            {!retry &&
              (whiteCanEstimate || blackCanEstimate ? (
                <div
                  className={
                    "accuracy-compare" +
                    (estRating !== null ? " has-rating" : "")
                  }
                >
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
                      {whiteCanEstimate ? `${whiteAccuracy}%` : "—"}
                    </strong>
                    {whiteEstRating !== null && (
                      <span className="acc-rating">
                        Est. ~{whiteEstRating}
                      </span>
                    )}
                  </div>
                  {estRating !== null && (
                    <div className="acc-est">
                      <small>Your rating</small>
                      <strong>~{estRating}</strong>
                    </div>
                  )}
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
                      {blackCanEstimate ? `${blackAccuracy}%` : "—"}
                    </strong>
                    {blackEstRating !== null && (
                      <span className="acc-rating">
                        Est. ~{blackEstRating}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="accuracy-note">
                  Accuracy needs {MIN_DECISIONS} moves outside the opening book
                  per player.
                </p>
              ))}
            <div className="coach-card" aria-live="polite">
              <BotAvatar
                size="md"
                bg="#2DD4BF"
                eyeColor="#0A201E"
                eyeStyle="round"
                mood={coachMood}
              />
              <div className="coach-speech">
                <div className="coach-speech-body">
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
                        {retry
                          ? `${white ? "White" : "Black"} to move`
                          : review.openingName}
                      </strong>
                    )}
                  </div>
                  <p>
                    {retry
                      ? solution
                        ? feedback
                        : hintShown && m?.bestMoveSan
                          ? `Hint: ${m.bestMoveSan}. Follow the arrow.`
                          : feedback ||
                            `Find a stronger move for ${white ? "White" : "Black"}.`
                      : m && explanation
                        ? m.coachNote
                        : "Press Play or scrub the timeline to walk through every move."}
                  </p>
                </div>

                {/* Inline Show Best, Retry & Next-of-type controls right inside the Coach card (zero layout jump) */}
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
                      className="coach-btn-retry"
                      onClick={() => setBestLineStep(null)}
                    >
                      Back
                    </button>
                  </div>
                ) : (
                  <div className="coach-inline-actions">
                    {retry && !solution && (
                      <button
                        type="button"
                        className="coach-btn-best"
                        onClick={() => {
                          setFeedback("");
                          setHintShown(true);
                        }}
                        disabled={hintShown}
                      >
                        <Sparkle weight="fill" />
                        {hintShown ? "Hint shown" : "Hint"}
                      </button>
                    )}
                    {retry && (
                      <button
                        type="button"
                        className="coach-btn-retry"
                        onClick={exitRetry}
                      >
                        Exit retry
                      </button>
                    )}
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
                          Show best
                        </button>
                      )}
                    {!retry && retryTarget && (
                      <button
                        type="button"
                        className="coach-btn-retry"
                        onClick={() => startRetry(retryTarget)}
                      >
                        <ArrowCounterClockwise />
                        Retry {label(retryTarget)}
                      </button>
                    )}
                    {m &&
                      m.color === game.playerColor &&
                      counts[m.classification] > 1 &&
                      !retry &&
                      !(
                        negative.includes(m.classification) &&
                        m.bestLineSan &&
                        m.bestLineSan.length > 0
                      ) && (
                        <button
                          type="button"
                          className="coach-btn-retry"
                          onClick={() => jump(m.classification)}
                        >
                          Next {quality[m.classification].label.toLowerCase()}
                          <ArrowRight />
                        </button>
                      )}
                  </div>
                )}
              </div>
            </div>
            {!retry && <div className="review-actions">{children}</div>}
          </div>
          {!retry && (
            <div className="review-stats">
              <div className="compare-head">
                <strong>{whiteDisplayName}</strong>
                <span>Move comparison</span>
                <strong>{blackDisplayName}</strong>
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
              ) : null}
              <p className="muted">
                Stockfish 19 · Depth {REVIEW_DEPTH} · {review.openingName}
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
          )}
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
