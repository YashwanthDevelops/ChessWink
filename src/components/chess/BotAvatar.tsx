"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

export type BotMood = "idle" | "thinking" | "surprised" | "happy";

interface BotAvatarProps {
  bg: string;
  eyeColor: string;
  eyeStyle?: "round" | "wide" | "narrow" | "angry" | "visor";
  mood?: BotMood;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "size-9 rounded-[10px]",
  md: "size-12 rounded-[13px]",
  lg: "size-16 rounded-[18px]",
};

/**
 * Expressive Take Take Take-style square geometric bot emblem with
 * blinking eyes while pondering and playful pinch reaction after moves.
 */
export function BotAvatar({
  bg,
  eyeColor,
  eyeStyle = "round",
  mood = "idle",
  size = "md",
  className,
}: BotAvatarProps) {
  const reduced = useEffectiveReducedMotion();

  return (
    <motion.div
      animate={
        reduced
          ? undefined
          : mood === "surprised"
            ? { scale: [1, 1.09, 0.96, 1], rotate: [0, -4, 2, 0] }
            : mood === "happy"
              ? { scale: [1, 1.06, 1], y: [0, -2, 0] }
              : { scale: 1, rotate: 0, y: 0 }
      }
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative flex shrink-0 items-center justify-center shadow-md select-none",
        SIZES[size],
        className
      )}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      {eyeStyle === "visor" ? (
        <motion.div
          animate={
            mood === "thinking"
              ? { scaleY: 0.35 }
              : mood === "surprised"
                ? { scaleX: 1.15 }
                : { scaleY: 1, scaleX: 1 }
          }
          transition={{ duration: reduced ? 0.08 : 0.16 }}
          className="h-[26%] w-[64%] rounded-full"
          style={{ backgroundColor: eyeColor }}
        />
      ) : (
        <div className="flex items-center gap-[14%] w-full justify-center">
          {[0, 1].map((idx) => (
            <motion.span
              key={idx}
              animate={
                mood === "thinking"
                  ? { scaleY: 0.22, y: 1 }
                  : mood === "surprised"
                    ? { scaleY: 1.18, y: -1 }
                    : { scaleY: 1, y: 0 }
              }
              transition={{ duration: reduced ? 0.08 : 0.15 }}
              className={cn(
                "block rounded-full",
                size === "sm"
                  ? "w-[5px] h-[10px]"
                  : size === "lg"
                    ? "w-[9px] h-[17px]"
                    : "w-[7px] h-[13px]",
                eyeStyle === "wide" && "w-[9px]",
                eyeStyle === "narrow" && "h-[8px]"
              )}
              style={{
                backgroundColor: eyeColor,
                transform:
                  eyeStyle === "angry"
                    ? `rotate(${idx === 0 ? 14 : -14}deg)`
                    : undefined,
              }}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}
