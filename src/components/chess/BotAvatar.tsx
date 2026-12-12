"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

export type BotMood = "idle" | "thinking" | "surprised" | "happy";

interface BotAvatarProps {
  botId?: string;
  bg: string;
  eyeColor: string;
  eyeStyle?: "round" | "wide" | "narrow" | "angry" | "visor";
  mood?: BotMood;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "size-10 rounded-[12px]",
  md: "size-12 rounded-[14px]",
  lg: "size-16 rounded-[18px]",
};

/**
 * Distinct, expressive illustrated character portraits for every ChessWink bot,
 * with unique accessories (crown, glasses, headphones, visor, headband, sprout)
 * and live animated mood reactions (thinking, happy, surprised).
 */
export function BotAvatar({
  botId,
  bg,
  eyeColor,
  eyeStyle = "round",
  mood = "idle",
  size = "md",
  className,
}: BotAvatarProps) {
  const reduced = useEffectiveReducedMotion();
  const uid = React.useId().replace(/:/g, "");

  return (
    <motion.div
      animate={
        reduced
          ? undefined
          : mood === "surprised"
            ? { scale: [1, 1.12, 0.96, 1], rotate: [0, -5, 3, 0] }
            : mood === "happy"
              ? { scale: [1, 1.08, 1], y: [0, -3, 0] }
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
        "relative flex shrink-0 items-center justify-center shadow-md select-none overflow-hidden ring-1 ring-white/15",
        SIZES[size],
        className,
      )}
      style={{
        background: `radial-gradient(circle at 30% 20%, ${bg}, #16161c 145%)`,
        boxShadow:
          mood === "thinking"
            ? "0 0 0 2px rgba(167,139,250,0.6), 0 4px 14px rgba(0,0,0,0.4)"
            : "0 3px 10px rgba(0,0,0,0.32)",
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="size-full" fill="none">
        <defs>
          <linearGradient id={`gloss-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft studio top highlight */}
        <ellipse cx="32" cy="12" rx="28" ry="14" fill={`url(#gloss-${uid})`} />

        {/* Bot-specific headwear / character accessories */}
        {botId === "milo-250" && (
          <g>
            <path
              d="M32 16V9M32 11c2-4 7-4 8-1-3 2-6 2-8 1zM32 12c-2-3-6-3-7 0 2 2 5 2 7 0z"
              stroke={eyeColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="#a7f3d0"
            />
          </g>
        )}

        {botId === "pip-450" && (
          <path
            d="M35 6l-7 10h6l-3 7 9-11h-6l1-6z"
            fill="#fde047"
            stroke="#1e1b4b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}

        {botId === "nora-900" && (
          <g stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round">
            <path d="M13 33v-4a19 19 0 0 1 38 0v4" fill="none" />
            <rect x="8" y="29" width="7" height="13" rx="3.5" fill="#e0f2fe" />
            <rect x="49" y="29" width="7" height="13" rx="3.5" fill="#e0f2fe" />
          </g>
        )}

        {botId === "leo-1150" && (
          <g>
            <rect x="10" y="16" width="44" height="6.5" rx="3" fill="#dc2626" />
            <circle cx="32" cy="19.2" r="2.2" fill="#fef08a" />
          </g>
        )}

        {botId === "soren-1400" && (
          <path
            d="M16 56l8-9h16l8 9"
            fill="#0f172a"
            fillOpacity="0.55"
            stroke="#99f6e4"
            strokeWidth="2"
          />
        )}

        {botId === "klara-1950" && (
          <path
            d="M16 20l4-10 7 6 5-7 5 7 7-6 4 10z"
            fill="#fff1f2"
            stroke="#4c0519"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        )}

        {botId === "viktor-2250" && (
          <g>
            <path
              d="M17 19l3-10 7 5 5-7 5 7 7-5 3 10z"
              fill="#fbbf24"
              stroke="#1e1b4b"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="14" r="2" fill="#ffffff" />
          </g>
        )}

        {/* Face plate */}
        <rect
          x="13"
          y="20"
          width="38"
          height="30"
          rx="13"
          fill="#ffffff"
          fillOpacity="0.16"
        />

        {/* Eyes */}
        {eyeStyle === "visor" ? (
          <motion.g
            animate={
              mood === "thinking" && !reduced ? { x: [-3, 3, -3] } : { x: 0 }
            }
            transition={
              mood === "thinking" && !reduced
                ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.2 }
            }
          >
            <rect x="17" y="28" width="30" height="10" rx="5" fill={eyeColor} />
            <rect
              x="21"
              y="31.5"
              width="10"
              height="3"
              rx="1.5"
              fill={botId === "viktor-2250" ? "#c4b5fd" : "#67e8f9"}
            />
            <circle
              cx="39"
              cy="33"
              r="2"
              fill={botId === "viktor-2250" ? "#fbbf24" : "#f9a8d4"}
            />
          </motion.g>
        ) : (
          <motion.g
            animate={
              mood === "thinking" && !reduced
                ? { x: [-2.5, 2.5, -2.5] }
                : mood === "surprised"
                  ? { scaleY: 1.18 }
                  : { x: 0, scaleY: 1 }
            }
            transition={
              mood === "thinking" && !reduced
                ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.18 }
            }
          >
            <ellipse
              cx="24.5"
              cy="33"
              rx={eyeStyle === "wide" ? 4.8 : 3.8}
              ry={mood === "happy" ? 3.2 : eyeStyle === "narrow" ? 3.4 : 5.4}
              fill={eyeColor}
            />
            <ellipse
              cx="39.5"
              cy="33"
              rx={eyeStyle === "wide" ? 4.8 : 3.8}
              ry={mood === "happy" ? 3.2 : eyeStyle === "narrow" ? 3.4 : 5.4}
              fill={eyeColor}
            />
            {/* Eye catchlights */}
            <circle cx="25.8" cy="31" r="1.4" fill="#ffffff" opacity="0.9" />
            <circle cx="40.8" cy="31" r="1.4" fill="#ffffff" opacity="0.9" />

            {/* Fierce eyebrows for angry style */}
            {eyeStyle === "angry" && (
              <path
                d="M19 25.5l9 3.2M45 25.5l-9 3.2"
                stroke={eyeColor}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}

            {/* Glasses for Tara */}
            {botId === "tara-650" && (
              <g stroke="#1c1917" strokeWidth="2.1" fill="none">
                <circle cx="24.5" cy="33" r="6.8" />
                <circle cx="39.5" cy="33" r="6.8" />
                <path d="M31.3 33h1.4" />
              </g>
            )}
          </motion.g>
        )}

        {/* Expressive Mouth */}
        {mood === "happy" ? (
          <path
            d="M25 43c2.5 3.6 11.5 3.6 14 0"
            stroke={eyeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : mood === "surprised" ? (
          <circle cx="32" cy="44" r="3" fill={eyeColor} />
        ) : mood === "thinking" ? (
          <path
            d="M27 44h10"
            stroke={eyeColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M27 43.2c2 2 8 2 10 0"
            stroke={eyeColor}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        )}
      </svg>
    </motion.div>
  );
}
