"use client";

import { motion } from "motion/react";
import { SPRINGS, getTieredTransition } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

export interface EvalBarProps {
  /** Advantage in pawns from White's perspective, e.g. +2.4 or -1.8 */
  evalPawns: number;
  /** Optional forced mate label, e.g. "M2" or "-M3" */
  mateLabel?: string | null;
  className?: string;
}

function evalToWhitePercent(pawns: number): number {
  const cp = pawns * 100;
  const winProb = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(4, Math.min(96, winProb));
}

export function EvalBar({ evalPawns, mateLabel, className }: EvalBarProps) {
  const reduced = useEffectiveReducedMotion();

  const whitePercent = mateLabel
    ? mateLabel.startsWith("-")
      ? 3
      : 97
    : evalToWhitePercent(evalPawns);

  const whiteWinning = mateLabel ? !mateLabel.startsWith("-") : evalPawns >= 0;
  const formatted = mateLabel
    ? mateLabel.replace("-", "")
    : `${Math.abs(evalPawns).toFixed(1)}`;

  return (
    <div
      role="meter"
      aria-label="Position evaluation"
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={Number(evalPawns.toFixed(1))}
      className={cn(
        "relative w-7 sm:w-8 overflow-hidden rounded-[var(--radius-sm)] select-none shrink-0",
        "bg-[var(--eval-black)] border border-[var(--border-strong)] shadow-inner",
        className,
      )}
    >
      {/* White advantage fill rising from bottom */}
      <motion.div
        animate={{ height: `${whitePercent}%` }}
        transition={getTieredTransition(SPRINGS.evalFluid, reduced)}
        className="absolute inset-x-0 bottom-0 bg-[var(--eval-white)]"
      />

      {/* Midline marker at 50% */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[var(--border-strong)] opacity-60" />

      {/* Score label pinned to the winning side */}
      <span
        className={cn(
          "pointer-events-none absolute inset-x-0 text-center font-mono text-[10px] font-bold tabular-nums leading-none tracking-tight",
          whiteWinning
            ? "bottom-1.5 text-[var(--eval-white-ink)]"
            : "top-1.5 text-[var(--eval-black-ink)]",
        )}
      >
        {formatted}
      </span>
    </div>
  );
}
