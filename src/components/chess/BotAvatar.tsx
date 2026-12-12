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
 * Expressive animated geometric bot avatar with scanning eyes while pondering,
 * cheerful bounce when ahead/capturing, and wide-eyed reaction on surprises.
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
            ? { scale: [1, 1.12, 0.95, 1], rotate: [0, -6, 3, 0] }
            : mood === "happy"
              ? { scale: [1, 1.09, 1], y: [0, -3, 0] }
              : mood === "thinking"
                ? { scale: [1, 1.03, 1] }
                : { scale: 1, rotate: 0, y: 0 }
      }
      transition={
        mood === "thinking" && !reduced
          ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
          : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn(
        "relative flex shrink-0 flex-col items-center justify-center shadow-md select-none overflow-hidden",
        SIZES[size],
        className,
      )}
      style={{
        backgroundColor: bg,
        boxShadow:
          mood === "thinking"
            ? `0 0 0 2px rgba(255,255,255,0.22), 0 4px 12px rgba(0,0,0,0.35)`
            : undefined,
      }}
      aria-hidden="true"
    >
      {/* Subtle top gloss */}
      <span className="pointer-events-none absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/25 to-transparent" />

      {eyeStyle === "visor" ? (
        <motion.div
          animate={
            mood === "thinking" && !reduced
              ? { x: [-2.5, 2.5, -2.5], scaleY: 0.7 }
              : mood === "surprised"
                ? { scaleX: 1.16, scaleY: 1.1 }
                : { x: 0, scaleY: 1, scaleX: 1 }
          }
          transition={
            mood === "thinking" && !reduced
              ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
              : { duration: reduced ? 0.08 : 0.16 }
          }
          className="relative z-10 h-[26%] w-[64%] rounded-full"
          style={{ backgroundColor: eyeColor }}
        />
      ) : (
        <div className="relative z-10 flex items-center gap-[15%] w-full justify-center">
          {[0, 1].map((idx) => (
            <motion.span
              key={idx}
              animate={
                mood === "thinking" && !reduced
                  ? { x: [-2, 2, -2], scaleY: [1, 0.3, 1] }
                  : mood === "surprised"
                    ? { scaleY: 1.24, scaleX: 1.12, y: -1 }
                    : mood === "happy"
                      ? { scaleY: 0.65, y: -1 }
                      : { x: 0, scaleY: 1, scaleX: 1, y: 0 }
              }
              transition={
                mood === "thinking" && !reduced
                  ? { duration: 1.25, repeat: Infinity, ease: "easeInOut" }
                  : { duration: reduced ? 0.08 : 0.16 }
              }
              className={cn(
                "block rounded-full",
                size === "sm"
                  ? "w-[5.5px] h-[10.5px]"
                  : size === "lg"
                    ? "w-[9.5px] h-[18px]"
                    : "w-[7px] h-[13.5px]",
                eyeStyle === "wide" && "w-[9px]",
                eyeStyle === "narrow" && "h-[8.5px]",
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
