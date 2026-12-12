"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  MOVE_CLASSIFICATIONS,
  type MoveClassification,
} from "@/lib/tokens";
import { EASE_DECISIVE, SPRINGS } from "@/lib/motion";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

interface MoveClassificationFXProps {
  classification: MoveClassification;
  col: number;
  row: number;
  fxKey: number;
}

/**
 * Distinct per-classification board animations so every move type
 * (Brilliant, Great, Best, Book, Good, Inaccuracy, Mistake, Blunder, Miss)
 * has its own unmistakable feel on the Tournament Sage board.
 */
export function MoveClassificationFX({
  classification,
  col,
  row,
  fxKey,
}: MoveClassificationFXProps) {
  const reduced = useEffectiveReducedMotion();
  const meta = MOVE_CLASSIFICATIONS[classification];

  const badgeAnimate = (() => {
    if (reduced) return { opacity: 1, scale: 1 };
    switch (classification) {
      case "brilliant":
        return { opacity: 1, scale: [0.4, 1.24, 1], rotate: [0, -8, 0] };
      case "great":
        return { opacity: 1, scale: [0.5, 1.15, 1], y: [6, -2, 0] };
      case "best":
        return { opacity: 1, scale: [0.55, 1.1, 1], rotate: [-28, 0] };
      case "inaccuracy":
        return { opacity: 1, scale: 1, rotate: [-8, 7, -3, 0] };
      case "mistake":
        return { opacity: 1, scale: [0.7, 1.06, 1], y: [-3, 3, 0] };
      case "blunder":
        return { opacity: 1, scale: [0.75, 1.12, 1], x: [-5, 5, -4, 3, 0] };
      case "miss":
        return { opacity: 1, scale: [0.8, 1.05, 1], x: [-3, 3, 0] };
      case "book":
      case "good":
      default:
        return { opacity: 1, scale: 1 };
    }
  })();

  const badgeTransition = (() => {
    if (reduced) return SPRINGS.reducedFade;
    if (
      classification === "blunder" ||
      classification === "inaccuracy" ||
      classification === "miss" ||
      classification === "mistake"
    ) {
      return { duration: 0.36, ease: EASE_DECISIVE };
    }
    if (classification === "brilliant" || classification === "great") {
      return { duration: 0.38, ease: EASE_DECISIVE };
    }
    return SPRINGS.badgePop;
  })();

  return (
    <div
      key={`${classification}-${fxKey}`}
      className="pointer-events-none absolute z-30 size-[12.5%]"
      style={{
        left: `${col * 12.5}%`,
        top: `${row * 12.5}%`,
      }}
    >
      {/* Square semantic wash flash */}
      {!reduced &&
        (classification === "brilliant" ||
          classification === "blunder" ||
          classification === "great" ||
          classification === "best") && (
          <motion.span
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            transition={{ duration: classification === "brilliant" ? 0.55 : 0.42 }}
            className="absolute inset-0"
            style={{ backgroundColor: meta.colorVar }}
          />
        )}

      {/* Brilliant !! — Expanding radial halo + 4 diagonal sparkle rays */}
      {!reduced && classification === "brilliant" && (
        <>
          <motion.span
            initial={{ scale: 0.55, opacity: 0.9 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 0.58, ease: "easeOut" }}
            className="absolute inset-1 rounded-full border-2"
            style={{ borderColor: meta.colorVar }}
          />
          {[0, 90, 180, 270].map((deg) => (
            <motion.span
              key={deg}
              initial={{ opacity: 0.95, scaleY: 0.2 }}
              animate={{ opacity: 0, scaleY: 1.25 }}
              transition={{ duration: 0.48, ease: "easeOut" }}
              className="absolute left-1/2 top-1/2 h-4 w-[2px] -translate-x-1/2 -translate-y-full origin-bottom rounded-full"
              style={{
                backgroundColor: meta.colorVar,
                transform: `translate(-50%, -100%) rotate(${deg + 45}deg) translateY(-10px)`,
              }}
            />
          ))}
        </>
      )}

      {/* Great ! — Concentric focus pulse */}
      {!reduced && classification === "great" && (
        <motion.span
          initial={{ scale: 0.7, opacity: 0.8 }}
          animate={{ scale: 1.35, opacity: 0 }}
          transition={{ duration: 0.42, ease: "easeOut" }}
          className="absolute inset-1.5 rounded-[10px] border-2"
          style={{ borderColor: meta.colorVar }}
        />
      )}

      {/* Miss × — Dashed fading ring */}
      {!reduced && classification === "miss" && (
        <motion.span
          initial={{ scale: 0.85, opacity: 0.85 }}
          animate={{ scale: 1.25, opacity: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="absolute inset-1 rounded-full border-2 border-dashed"
          style={{ borderColor: meta.colorVar }}
        />
      )}

      {/* Blunder ?? — Sharp crimson impact ring */}
      {!reduced && classification === "blunder" && (
        <motion.span
          initial={{ scale: 0.85, opacity: 0.9 }}
          animate={{ scale: 1.3, opacity: 0 }}
          transition={{ duration: 0.36, ease: "easeOut" }}
          className="absolute inset-1 rounded-[8px] border-[3px]"
          style={{ borderColor: meta.colorVar }}
        />
      )}

      {/* Rounded-square on-board badge */}
      <motion.span
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
        animate={badgeAnimate}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
        transition={badgeTransition}
        className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-[7px] font-mono text-[10px] font-extrabold leading-none shadow-md ring-2 ring-[var(--arena-canvas)]"
        style={{
          backgroundColor: meta.colorVar,
          color: meta.inkVar,
        }}
      >
        {meta.symbol}
      </motion.span>
    </div>
  );
}
