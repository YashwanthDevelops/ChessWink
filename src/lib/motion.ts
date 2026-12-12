import type { Transition } from "motion/react";

/**
 * Tactile Precision — Calibrated Motion Grammar
 * Informed by 20fps Take Take Take observations:
 * fast straight-line piece glides (~150ms, zero wobble),
 * crisp on-board badge pops, and smooth critically-damped sheet settles (~340ms).
 */
export const EASE_DECISIVE = [0.22, 1, 0.36, 1] as const;

export const SPRINGS = {
  /** Fast, decisive piece glide (~150ms, zero rubbery wobble) */
  pieceGlide: {
    duration: 0.15,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  /** Instantaneous legal dot & capture ring reveal (~80ms) */
  selectionSnap: {
    duration: 0.08,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  /** Captured piece soft cross-fade underneath arriving attacker */
  captureFade: {
    duration: 0.13,
    ease: "easeOut",
  } satisfies Transition,

  /** Crisp rounded-square badge pop on destination square */
  badgePop: {
    type: "spring",
    stiffness: 560,
    damping: 28,
    mass: 0.7,
  } satisfies Transition,

  /** Bottom sheet rise over anchored board (~340ms ease-out, zero bounce) */
  sheetRise: {
    duration: 0.34,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  /** Conversational Coach bubble & move pill reveal */
  panelMorph: {
    duration: 0.24,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  /** Sliding active pill inside segmented controls */
  segmentedPill: {
    type: "spring",
    stiffness: 520,
    damping: 38,
    mass: 0.7,
  } satisfies Transition,

  /** Smooth fluid eval bar transition */
  evalFluid: {
    duration: 0.32,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  /** Tier-2 softened fallback when user prefers reduced motion (<=140ms fade) */
  reducedFade: {
    duration: 0.12,
    ease: EASE_DECISIVE,
  } satisfies Transition,
} as const;

export function getTieredTransition(
  normal: Transition,
  reduced: boolean,
): Transition {
  return reduced ? SPRINGS.reducedFade : normal;
}
