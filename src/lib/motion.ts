import type { Transition } from "motion/react";

export const EASE_DECISIVE = [0.22, 1, 0.36, 1] as const;

export const SPRINGS = {
  pieceGlide: {
    duration: 0.15,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  selectionSnap: {
    duration: 0.08,
    ease: EASE_DECISIVE,
  } satisfies Transition,

  captureFade: {
    duration: 0.13,
    ease: "easeOut",
  } satisfies Transition,

  badgePop: {
    type: "spring",
    stiffness: 560,
    damping: 28,
    mass: 0.7,
  } satisfies Transition,

  panelMorph: {
    duration: 0.24,
    ease: EASE_DECISIVE,
  } satisfies Transition,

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
