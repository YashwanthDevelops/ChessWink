"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  ArrowCounterClockwise,
  Crown,
  Medal,
  Sparkle,
} from "@phosphor-icons/react";
import type { FullGameReview } from "@/engine/reviewEngine";
import {
  MOVE_CLASSIFICATIONS,
  type MoveClassification,
} from "@/lib/tokens";
import { EASE_DECISIVE, SPRINGS, getTieredTransition } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

interface SummaryReviewPanelProps {
  review: FullGameReview;
  playerColor: "w" | "b";
  activePly: number;
  onSelectPly: (ply: number) => void;
  onRetryMistake?: (ply: number) => void;
  compact?: boolean;
}

const QUALITY_COLS: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "inaccuracy",
  "mistake",
  "blunder",
];

function AnimatedStat({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduced = useEffectiveReducedMotion();
  const [display, setDisplay] = React.useState(reduced ? value : 0);

  React.useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 480);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return (
    <>
      {Number.isInteger(value) ? Math.round(display) : display.toFixed(1)}
      {suffix}
    </>
  );
}

export function SummaryReviewPanel({
  review,
  playerColor,
  activePly,
  onSelectPly,
  onRetryMistake,
  compact = false,
}: SummaryReviewPanelProps) {
  const reduced = useEffectiveReducedMotion();

  const playerAcc =
    playerColor === "w" ? review.whiteAccuracy : review.blackAccuracy;
  const playerElo =
    playerColor === "w" ? review.whiteEstimatedElo : review.blackEstimatedElo;
  const playerPhases =
    playerColor === "w" ? review.whitePhases : review.blackPhases;
  const playerCounts =
    playerColor === "w" ? review.whiteCounts : review.blackCounts;

  const evals =
    review.evalSeries.length > 1 ? review.evalSeries : [0.2, 0.2];

  // Key badge peaks pinned directly on the evaluation timeline (Take Take Take style!)
  const keyPeaks = React.useMemo(() => {
    const notable = review.moves.filter((m) =>
      ["brilliant", "great", "blunder", "mistake", "miss"].includes(
        m.classification
      )
    );
    return notable.slice(-6);
  }, [review.moves]);

  const firstMistake = React.useMemo(
    () =>
      review.moves.find(
        (m) =>
          m.color === playerColor &&
          (m.classification === "blunder" ||
            m.classification === "mistake" ||
            m.classification === "miss")
      ) ?? null,
    [review.moves, playerColor]
  );

  const selectedMove =
    activePly > 0 ? review.moves[activePly - 1] ?? null : null;

  // Timeline SVG math
  const width = 340;
  const height = 74;
  const padX = 14;
  const innerW = width - padX * 2;
  const getCoord = (idx: number, val: number) => {
    const x = padX + (idx / Math.max(1, evals.length - 1)) * innerW;
    const clamped = Math.max(-5, Math.min(5, val));
    const y = height / 2 - (clamped / 5) * (height / 2 - 14);
    return { x, y };
  };

  const points = evals.map((v, i) => getCoord(i, v));
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${(padX + innerW).toFixed(1)} ${height / 2} L ${padX} ${height / 2} Z`;

  const clampedPly = Math.max(0, Math.min(evals.length - 1, activePly));
  const scrubberX = getCoord(clampedPly, evals[clampedPly]).x;

  const jumpToClassification = (cls: MoveClassification) => {
    const match = review.moves.find(
      (m) => m.color === playerColor && m.classification === cls
    );
    if (match) {
      if (cls === "brilliant") soundEngine.play("brilliant");
      else if (cls === "blunder" || cls === "mistake" || cls === "miss")
        soundEngine.play("blunder");
      else soundEngine.play("best");
      onSelectPly(match.ply);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Interactive Advantage Timeline with Pinned !! / ?? Badges */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#A6A6B2]">
            {review.openingName}
          </span>
          <span className="font-mono font-bold tabular-nums text-[#C5C8FF]">
            {selectedMove
              ? `${selectedMove.moveNumber}. ${selectedMove.san} (${selectedMove.evalAfterPawns >= 0 ? "+" : ""}${selectedMove.evalAfterPawns.toFixed(1)})`
              : `${evals[evals.length - 1] >= 0 ? "+" : ""}${evals[evals.length - 1].toFixed(1)}`}
          </span>
        </div>

        <div className="relative w-full h-[78px] select-none">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-full overflow-visible"
            aria-label="Evaluation advantage timeline"
          >
            <line
              x1={padX}
              y1={height / 2}
              x2={width - padX}
              y2={height / 2}
              stroke="rgba(255,255,255,0.16)"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            <motion.path
              d={areaPath}
              fill="rgba(103, 65, 255, 0.22)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0.1 : 0.4 }}
            />
            <motion.path
              d={linePath}
              fill="none"
              stroke="#8E7BFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduced ? 0.12 : 0.55, ease: EASE_DECISIVE }}
            />
            {/* Vertical Scrubber Line — GPU x transform */}
            <motion.line
              x1={0}
              x2={0}
              y1={8}
              y2={height - 6}
              initial={{ x: scrubberX }}
              animate={{ x: scrubberX }}
              transition={getTieredTransition(SPRINGS.pieceGlide, reduced)}
              stroke="#FFFFFF"
              strokeOpacity={0.5}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>

          {/* Pinned Interactive Badges on Peaks/Troughs */}
          {keyPeaks.map((m) => {
            const meta = MOVE_CLASSIFICATIONS[m.classification];
            const pos = getCoord(m.ply, m.evalAfterPawns);
            const active = m.ply === activePly;
            return (
              <motion.button
                key={m.ply}
                type="button"
                onClick={() => {
                  if (m.classification === "brilliant") soundEngine.play("brilliant");
                  else if (m.classification === "blunder") soundEngine.play("blunder");
                  else soundEngine.play("click");
                  onSelectPly(m.ply);
                }}
                animate={{ scale: active ? 1.28 : 0.94 }}
                transition={SPRINGS.badgePop}
                aria-label={`Jump to ${meta.label} move ${m.san}`}
                className="focus-ring absolute -translate-x-1/2 -translate-y-1/2 flex size-[22px] items-center justify-center rounded-[6px] font-mono text-[10px] font-extrabold leading-none shadow-md cursor-pointer ring-2 ring-[#222222]"
                style={{
                  left: `${(pos.x / width) * 100}%`,
                  top: `${(pos.y / height) * 100}%`,
                  backgroundColor: meta.colorVar,
                  color: meta.inkVar,
                  zIndex: active ? 20 : 10,
                }}
              >
                {meta.symbol}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* 2. Take Take Take 6-Column Move Quality Pill Card */}
      <div className="grid grid-cols-6 gap-1 rounded-[20px] bg-[#1B1A24] p-2.5 border border-white/[0.06]">
        {QUALITY_COLS.map((cls, i) => {
          const meta = MOVE_CLASSIFICATIONS[cls];
          const count = playerCounts[cls];
          return (
            <motion.button
              key={cls}
              type="button"
              disabled={count === 0}
              onClick={() => jumpToClassification(cls)}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: reduced ? 0 : 0.08 + i * 0.03,
                duration: 0.2,
                ease: EASE_DECISIVE,
              }}
              className="focus-ring flex flex-col items-center gap-1.5 rounded-[12px] py-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-default hover:bg-white/[0.05] transition-colors"
              title={`${meta.label}: ${count}`}
            >
              <span
                className="flex size-7 items-center justify-center rounded-[8px] font-mono text-[11px] font-extrabold leading-none shadow-sm"
                style={{
                  backgroundColor: meta.colorVar,
                  color: meta.inkVar,
                }}
              >
                {meta.symbol}
              </span>
              <span className="font-mono text-xs font-extrabold tabular-nums text-white">
                {count}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* 3. Game Accuracy + Phase Bars (Opening / Middlegame / Endgame) */}
      <div className="rounded-[20px] bg-[#1B1A24] p-4 border border-white/[0.06] space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold text-white">Game accuracy</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#A6A6B2]">
              <Crown weight="fill" className="size-3.5 text-[#F5C04C]" />
              <AnimatedStat value={playerElo} /> ELO
            </span>
            <span className="font-mono text-xl font-extrabold tabular-nums text-white">
              <AnimatedStat value={playerAcc} suffix="%" />
            </span>
          </div>
        </div>

        <div className="space-y-2 border-t border-white/[0.06] pt-3">
          {(
            [
              ["Opening", playerPhases.opening],
              ["Middlegame", playerPhases.middlegame],
              ["Endgame", playerPhases.endgame],
            ] as const
          ).map(([label, pct], i) => (
            <div key={label} className="flex items-center gap-3 text-xs">
              <span className="w-20 font-medium text-[#A6A6B2]">{label}</span>
              <div className="flex-1 h-2 rounded-full overflow-hidden bg-white/[0.08]">
                <motion.div
                  initial={reduced ? { width: `${pct}%` } : { width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{
                    delay: reduced ? 0 : 0.16 + i * 0.06,
                    duration: reduced ? 0.12 : 0.48,
                    ease: EASE_DECISIVE,
                  }}
                  className="h-full rounded-full bg-[#6741FF]"
                />
              </div>
              <span className="w-9 text-right font-mono font-bold tabular-nums text-white">
                {pct}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Medals Strip (Take Take Take Reward Tiles) */}
      {!compact && review.medals.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {review.medals.slice(0, 3).map((m) => (
            <div
              key={m.id}
              className="rounded-[18px] bg-[#1B1A24] border border-white/[0.06] p-3 flex flex-col items-center text-center gap-1.5"
            >
              <span
                className="flex size-9 items-center justify-center rounded-full font-mono text-xs font-extrabold shadow-md"
                style={{ backgroundColor: m.colorVar, color: "#111111" }}
              >
                {m.badge === "B" ? <Medal weight="fill" className="size-4" /> : m.badge}
              </span>
              <span className="text-xs font-bold text-white leading-tight">
                {m.title}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 5. Active Move Coach Bubble + Retry Mistake Action */}
      {selectedMove && (
        <div
          className="rounded-[20px] p-3.5 border space-y-2.5"
          style={{
            backgroundColor: "var(--arena-bubble)",
            borderColor: "var(--arena-bubble-border)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <Sparkle weight="fill" className="size-3.5 text-[#C5C8FF]" />
              {MOVE_CLASSIFICATIONS[selectedMove.classification].label} ·{" "}
              {selectedMove.san}
            </span>
            {selectedMove.bestMoveSan &&
              selectedMove.bestMoveSan !== selectedMove.san && (
                <span className="font-mono text-[11px] font-bold text-[#17D674]">
                  Best: {selectedMove.bestMoveSan}
                </span>
              )}
          </div>
          <p className="text-xs sm:text-[13px] text-[#D8D8E6] leading-relaxed">
            {selectedMove.coachNote}
          </p>
        </div>
      )}

      {firstMistake && onRetryMistake && (
        <button
          type="button"
          onClick={() => {
            soundEngine.play("click");
            onRetryMistake(firstMistake.ply);
          }}
          className="focus-ring w-full h-11 rounded-[14px] bg-white/[0.08] hover:bg-white/[0.13] border border-white/10 text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowCounterClockwise weight="bold" className="size-4 text-[#F27652]" />
          Retry your mistake ({firstMistake.moveNumber}. {firstMistake.san})
        </button>
      )}
    </div>
  );
}
