"use client";

import { AnimatePresence, motion } from "motion/react";
import { Clock } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

export interface ClockPillProps {
  /** Remaining time in milliseconds */
  timeMs: number;
  active: boolean;
  /** Increment pulse indicator (change counter to re-trigger animation) */
  incrementSec?: number;
  incrementPulseKey?: number;
  className?: string;
}

function formatChessClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);

  if (totalSec < 20) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${mins}:${String(secs).padStart(2, "0")}.${tenths}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ClockPill({
  timeMs,
  active,
  incrementSec = 0,
  incrementPulseKey = 0,
  className,
}: ClockPillProps) {
  const reduced = useEffectiveReducedMotion();
  const isUrgent = timeMs <= 0 || (active && timeMs < 20_000);
  const formatted = formatChessClock(timeMs);

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <div
        aria-label={`Time remaining ${formatted}`}
        className={cn(
          "clock-pill inline-flex items-center gap-2 rounded-[var(--radius-sm)] px-3 py-1.5",
          "font-mono text-base font-bold tabular-nums tracking-tight select-none",
          "border transition-[background-color,color,border-color] duration-150",
          isUrgent
            ? "bg-[var(--clock-danger-bg)] text-[var(--clock-danger-ink)] border-transparent"
            : active
              ? "bg-[var(--clock-active-bg)] text-[var(--clock-active-ink)] border-transparent shadow-sm"
              : "bg-[var(--clock-idle-bg)] text-[var(--clock-idle-ink)] border-[var(--border-subtle)]",
        )}
      >
        <Clock
          weight={active ? "fill" : "bold"}
          className={cn(
            "size-4 shrink-0 transition-opacity",
            active ? "opacity-90" : "opacity-50",
          )}
          aria-hidden="true"
        />
        <span>{formatted}</span>
      </div>

      {/* Increment +2s micro-pop */}
      <AnimatePresence>
        {incrementSec > 0 && incrementPulseKey > 0 && (
          <motion.span
            key={incrementPulseKey}
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.85 }
            }
            animate={
              reduced
                ? { opacity: [1, 1, 0] }
                : { opacity: [0, 1, 1, 0], y: -14, scale: 1 }
            }
            exit={{ opacity: 0, y: reduced ? 0 : -22 }}
            transition={{ duration: 0.85, ease: "easeOut" }}
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 right-1 font-mono text-xs font-extrabold tabular-nums"
            style={{ color: "var(--clock-increment-ink)" }}
          >
            +{incrementSec}s
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
