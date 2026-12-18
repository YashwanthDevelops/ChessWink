"use client";

import * as React from "react";
import { motion } from "motion/react";
import { MOVE_CLASSIFICATIONS, type MoveClassification } from "@/lib/tokens";
import { EASE_DECISIVE, SPRINGS } from "@/lib/motion";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { ClassificationIcon } from "@/components/ui/ClassificationIcon";

export function badgePosition({ col, row }: { col: number; row: number }) {
  return {
    top: row === 0 ? "3%" : "-10%",
    right: col === 7 ? "3%" : "-10%",
    width: "clamp(22px, 40%, 34px)",
    height: "clamp(22px, 40%, 34px)",
  };
}

interface MoveClassificationFXProps {
  classification: MoveClassification;
  col: number;
  row: number;
  fxKey: number;
  banner?: string;
  spotlight?: boolean;
}

/**
 * Distinct per-classification board animations with crisp circular SVG badges,
 * optional spotlight dim, and sliding italic callout pills (e.g. BRILLIANT !!,
 * QUEEN SACRIFICE!, BLUNDER ??) modeled on high-craft chess replays.
 */
export function MoveClassificationFX({
  classification,
  col,
  row,
  fxKey,
  banner,
  spotlight = false,
}: MoveClassificationFXProps) {
  const reduced = useEffectiveReducedMotion();
  const meta = MOVE_CLASSIFICATIONS[classification];
  const isGoldBanner = banner === "QUEEN SACRIFICE!" || banner === "CHECKMATE!";
  const pillBg = isGoldBanner ? "#F5C542" : meta.colorVar;
  const pillInk = isGoldBanner ? "#16161B" : meta.inkVar;
  const extendLeft = col >= 3;

  const badgeAnimate = (() => {
    if (reduced) return { opacity: 1, scale: 1 };
    switch (classification) {
      case "brilliant":
        return {
          opacity: 1,
          scale: [0.35, 1.28, 0.96, 1],
          rotate: [0, -10, 4, 0],
        };
      case "great":
        return { opacity: 1, scale: [0.45, 1.2, 1], y: [7, -3, 0] };
      case "best":
        return { opacity: 1, scale: [0.5, 1.16, 1], rotate: [-36, 6, 0] };
      case "inaccuracy":
        return { opacity: 1, scale: [0.65, 1.06, 1], rotate: [-10, 8, -4, 0] };
      case "mistake":
        return { opacity: 1, scale: [0.65, 1.08, 1], y: [-5, 3, 0] };
      case "blunder":
        return { opacity: 1, scale: [0.7, 1.16, 1], x: [-6, 6, -4, 3, 0] };
      case "miss":
        return { opacity: 1, scale: [0.75, 1.1, 1], x: [-4, 4, 0] };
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
      return { duration: 0.4, ease: EASE_DECISIVE };
    }
    if (
      classification === "best" ||
      classification === "brilliant" ||
      classification === "great"
    ) {
      return { duration: 0.44, ease: EASE_DECISIVE };
    }
    return SPRINGS.badgePop;
  })();

  return (
    <motion.div
      key={`fx-root-${classification}-${fxKey}`}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0.08 : 0.14 } }}
      className="pointer-events-none absolute inset-0"
    >
      {/* Optional dramatic spotlight vignette dimming non-active squares */}
      {!reduced && spotlight && (
        <motion.div
          key={`spot-${fxKey}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.48, 0.42, 0] }}
          transition={{ duration: 1.55, times: [0, 0.16, 0.72, 1] }}
          className="pointer-events-none absolute inset-0 z-20"
          style={{
            background: `radial-gradient(circle at ${(col + 0.5) * 12.5}% ${(row + 0.5) * 12.5}%, transparent 8%, rgba(8, 8, 14, 0.78) 38%)`,
          }}
        />
      )}

      <div
        key={`${classification}-${fxKey}`}
        className="pointer-events-none absolute z-30 size-[12.5%]"
        style={{
          left: `${col * 12.5}%`,
          top: `${row * 12.5}%`,
        }}
      >
        {/* Square semantic flash */}
        {!reduced &&
          (classification === "brilliant" ||
            classification === "blunder" ||
            classification === "great" ||
            classification === "best" ||
            isGoldBanner) && (
            <motion.span
              initial={{ opacity: 0.62 }}
              animate={{ opacity: 0 }}
              transition={{
                duration: classification === "brilliant" ? 0.68 : 0.48,
              }}
              className="absolute inset-0"
              style={{ backgroundColor: pillBg }}
            />
          )}

        {/* Brilliant !! — Expanding radial halo + 6 sparkle rays */}
        {!reduced && classification === "brilliant" && (
          <>
            <motion.span
              initial={{ scale: 0.55, opacity: 0.95 }}
              animate={{ scale: 1.65, opacity: 0 }}
              transition={{ duration: 0.65, ease: "easeOut" }}
              className="absolute inset-1 rounded-full border-[2.5px]"
              style={{ borderColor: meta.colorVar }}
            />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <span
                key={deg}
                className="absolute left-1/2 top-1/2 h-4 w-[2.5px] origin-bottom"
                style={{
                  transform: `translate(-50%, -100%) rotate(${deg + 30}deg) translateY(-12px)`,
                }}
              >
                <motion.span
                  initial={{ opacity: 0.95, scaleY: 0.2 }}
                  animate={{ opacity: 0, scaleY: 1.35 }}
                  transition={{ duration: 0.52, ease: "easeOut" }}
                  className="block size-full origin-bottom rounded-full"
                  style={{ backgroundColor: meta.colorVar }}
                />
              </span>
            ))}
          </>
        )}

        {/* Great ! — Concentric ring pulse */}
        {!reduced && classification === "great" && (
          <motion.span
            initial={{ scale: 0.7, opacity: 0.85 }}
            animate={{ scale: 1.4, opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="absolute inset-1.5 rounded-full border-2"
            style={{ borderColor: meta.colorVar }}
          />
        )}

        {/* Miss × — Dashed fading ring */}
        {!reduced && classification === "miss" && (
          <motion.span
            initial={{ scale: 0.85, opacity: 0.85 }}
            animate={{ scale: 1.3, opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="absolute inset-1 rounded-full border-2 border-dashed"
            style={{ borderColor: meta.colorVar }}
          />
        )}

        {/* Blunder ?? — Crimson impact ring */}
        {!reduced && classification === "blunder" && (
          <motion.span
            initial={{ scale: 0.85, opacity: 0.9 }}
            animate={{ scale: 1.35, opacity: 0 }}
            transition={{ duration: 0.38, ease: "easeOut" }}
            className="absolute inset-1 rounded-full border-[3px]"
            style={{ borderColor: meta.colorVar }}
          />
        )}

        {/* Sliding italic callout banner (BRILLIANT !! / QUEEN SACRIFICE! / BLUNDER ??) */}
        {banner && !reduced && (
          <motion.span
            initial={{ opacity: 0, x: extendLeft ? 14 : -14, scale: 0.88 }}
            animate={{
              opacity: [0, 1, 1, 0],
              x: [extendLeft ? 14 : -14, 0, 0, extendLeft ? 10 : -10],
              scale: [0.88, 1, 1, 0.94],
            }}
            transition={{ duration: 1.75, times: [0, 0.14, 0.8, 1] }}
            className="absolute z-30 flex items-center whitespace-nowrap rounded-full px-3 py-1 font-extrabold italic tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.48)]"
            style={{
              top: row === 0 ? "5%" : "-8%",
              right: extendLeft ? (col === 7 ? "36%" : "24%") : undefined,
              left: extendLeft ? undefined : "102%",
              maxWidth: "min(220px, 55vw)",
              fontSize: "clamp(10px, 1.3vw, 13px)",
              backgroundColor: pillBg,
              color: pillInk,
            }}
          >
            {banner}
          </motion.span>
        )}

        {/* Bold rounded-square white-rimmed SVG badge */}
        <motion.span
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
          animate={badgeAnimate}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.65 }}
          transition={badgeTransition}
          className="absolute z-35 flex items-center justify-center rounded-[9px] shadow-[0_4px_12px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.34)] ring-[2.5px] ring-white/95"
          style={{
            ...badgePosition({ col, row }),
            backgroundColor: meta.colorVar,
            color: meta.inkVar,
          }}
        >
          <ClassificationIcon classification={classification} />
        </motion.span>
      </div>
    </motion.div>
  );
}
