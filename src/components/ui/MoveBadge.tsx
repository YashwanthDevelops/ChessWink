"use client";

import { motion } from "motion/react";
import { MOVE_CLASSIFICATIONS, type MoveClassification } from "@/lib/tokens";
import { SPRINGS, getTieredTransition } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { ClassificationIcon } from "@/components/ui/ClassificationIcon";

export interface MoveBadgeProps {
  classification: MoveClassification;
  variant?: "pill" | "board";
  count?: number;
  className?: string;
}

export function MoveBadge({
  classification,
  variant = "pill",
  count,
  className,
}: MoveBadgeProps) {
  const meta = MOVE_CLASSIFICATIONS[classification];
  const reduced = useEffectiveReducedMotion();

  if (variant === "board") {
    return (
      <motion.div
        key={classification}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.45, y: 4 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
        transition={getTieredTransition(SPRINGS.badgePop, reduced)}
        className={cn(
          "relative flex items-center justify-center rounded-full select-none",
          "size-8 shadow-md ring-2 ring-[#151518]",
          className,
        )}
        style={{
          backgroundColor: meta.colorVar,
          color: meta.inkVar,
        }}
        title={meta.label}
      >
        {!reduced && classification === "brilliant" && (
          <motion.span
            initial={{ scale: 0.8, opacity: 0.85 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ backgroundColor: meta.colorVar }}
          />
        )}
        <ClassificationIcon
          classification={classification}
          className="relative z-10 size-[66%]"
        />
      </motion.div>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap",
        "bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]",
        className,
      )}
    >
      <span
        className="inline-flex size-5 items-center justify-center rounded-full shrink-0"
        style={{
          backgroundColor: meta.colorVar,
          color: meta.inkVar,
        }}
      >
        <ClassificationIcon
          classification={classification}
          className="size-[68%]"
        />
      </span>
      <span className="text-[var(--text-primary)]">{meta.label}</span>
      {typeof count === "number" && (
        <span className="ml-auto font-mono tabular-nums text-[var(--text-secondary)]">
          {count}
        </span>
      )}
    </span>
  );
}
