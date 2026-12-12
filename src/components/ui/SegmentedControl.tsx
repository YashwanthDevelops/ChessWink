"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { SPRINGS, getTieredTransition } from "@/lib/motion";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  layoutId: string;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  layoutId,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const reduced = useEffectiveReducedMotion();

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center p-1 rounded-[var(--radius-md)] max-w-full",
        "bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]",
        fullWidth && "grid w-full",
        className,
      )}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "focus-ring relative z-10 inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap select-none cursor-pointer font-semibold transition-colors duration-150",
              size === "sm"
                ? "h-8 px-2.5 text-xs rounded-[calc(var(--radius-md)-4px)]"
                : "h-9 px-2.5 sm:px-3.5 text-xs sm:text-sm rounded-[calc(var(--radius-md)-4px)]",
              active
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={getTieredTransition(SPRINGS.segmentedPill, reduced)}
                className="absolute inset-0 -z-10 rounded-[calc(var(--radius-md)-4px)] bg-[var(--bg-surface-3)] border border-[var(--border-strong)] shadow-[inset_0_1px_0_var(--sheen-top)]"
              />
            )}
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
