"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Smiley,
  SpeakerHigh,
  SpeakerSlash,
  Sparkle,
} from "@phosphor-icons/react";
import {
  ANIMATED_EMOTES,
  QUICK_TAUNTS,
  parseEmoteText,
  type EmoteId,
} from "@/lib/emotes";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import styles from "./EmoteReactions.module.css";

export interface ActiveEmote {
  id: string;
  from: "w" | "b";
  text: string;
}

const TEAM_PALETTE = {
  w: {
    tunic: "#6741FF",
    tunicShade: "#4B28D4",
    gem: "#38E8C6",
    accent: "#9C84FF",
  },
  b: {
    tunic: "#E53E5D",
    tunicShade: "#B42340",
    gem: "#53C7FF",
    accent: "#FF7D96",
  },
} as const;

function KingCrown({
  gem,
  className,
}: {
  gem: string;
  className?: string;
}) {
  return (
    <g className={className}>
      <path
        d="M20 34 L16 14 L32 23 L42 10 L52 23 L68 14 L64 34 Z"
        fill="#F7C948"
        stroke="#15141D"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M21 31 L63 31 L61 36 L23 36 Z"
        fill="#D99B16"
        stroke="#15141D"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="24" r="3.4" fill={gem} stroke="#15141D" strokeWidth="2" />
      <circle cx="28" cy="26" r="2.2" fill="#FFF3C4" stroke="#15141D" strokeWidth="1.6" />
      <circle cx="56" cy="26" r="2.2" fill="#FFF3C4" stroke="#15141D" strokeWidth="1.6" />
      <circle cx="42" cy="9" r="2.8" fill="#FFE07D" stroke="#15141D" strokeWidth="2" />
    </g>
  );
}

function KingShoulders({
  tunic,
  tunicShade,
}: {
  tunic: string;
  tunicShade: string;
}) {
  return (
    <g>
      <path
        d="M14 82 C16 66 26 62 42 62 C58 62 68 66 70 82 Z"
        fill={tunic}
        stroke="#15141D"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M28 63 L42 74 L56 63"
        fill="none"
        stroke={tunicShade}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="74" r="3.2" fill="#F7C948" stroke="#15141D" strokeWidth="2" />
    </g>
  );
}

function KingFaceBase({ skin = "#FFD2A8" }: { skin?: string }) {
  return (
    <g>
      {/* Ears */}
      <circle cx="19" cy="48" r="5" fill={skin} stroke="#15141D" strokeWidth="3" />
      <circle cx="65" cy="48" r="5" fill={skin} stroke="#15141D" strokeWidth="3" />
      {/* Face */}
      <rect
        x="20"
        y="30"
        width="44"
        height="36"
        rx="16"
        fill={skin}
        stroke="#15141D"
        strokeWidth="3.4"
      />
      {/* Cheek shine */}
      <ellipse cx="29" cy="39" rx="4" ry="2.2" fill="#FFFFFF" opacity="0.38" />
    </g>
  );
}

function KingBeard({ y = 55, wide = false }: { y?: number; wide?: boolean }) {
  return (
    <g>
      {/* Full royal chin beard */}
      <path
        d={
          wide
            ? `M22 ${y - 4} Q22 ${y + 18} 42 ${y + 18} Q62 ${y + 18} 62 ${y - 4} L54 ${y - 1} L42 ${y + 6} L30 ${y - 1} Z`
            : `M24 ${y - 4} Q25 ${y + 15} 42 ${y + 15} Q59 ${y + 15} 60 ${y - 4} L52 ${y} L42 ${y + 3} L32 ${y} Z`
        }
        fill="#6E4427"
        stroke="#15141D"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Handlebar mustache */}
      <path
        d={`M42 ${y - 2} C36 ${y - 7} 26 ${y - 6} 23 ${y - 1} C27 ${y + 3} 36 ${y + 3} 42 ${y} C48 ${y + 3} 57 ${y + 3} 61 ${y - 1} C58 ${y - 6} 48 ${y - 7} 42 ${y - 2} Z`}
        fill="#8A5633"
        stroke="#15141D"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function RoyalEmoteArt({
  id,
  side,
  animate,
}: {
  id: EmoteId;
  side: "w" | "b";
  animate: boolean;
}) {
  const palette = TEAM_PALETTE[side];

  return (
    <svg
      viewBox="0 0 84 84"
      className={styles.artSvg}
      data-animate={animate}
      aria-hidden="true"
    >
      <KingShoulders tunic={palette.tunic} tunicShade={palette.tunicShade} />

      {id === "laugh" && (
        <>
          <g className={`${styles.partBottom} ${styles.laughHead}`}>
            <KingFaceBase />
            {/* Rosy laughing cheeks */}
            <circle cx="28" cy="50" r="4" fill="#FF7B89" opacity="0.55" />
            <circle cx="56" cy="50" r="4" fill="#FF7B89" opacity="0.55" />
            {/* Wide open laughing mouth */}
            <KingBeard y={58} wide />
            <path
              className={`${styles.part} ${styles.laughMouth}`}
              d="M31 53 Q42 51 53 53 C53 64 31 64 31 53 Z"
              fill="#7A1328"
              stroke="#15141D"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M34 54 L50 54 L49 57 L35 57 Z" fill="#FFFFFF" />
            <ellipse cx="42" cy="60.5" rx="5.5" ry="2.4" fill="#FF6B8B" />
            {/* Happy squeezed ^ ^ eyes */}
            <path
              d="M28 45 Q33 39 38 45"
              fill="none"
              stroke="#15141D"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M46 45 Q51 39 56 45"
              fill="none"
              stroke="#15141D"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            {/* Raised brows */}
            <path d="M27 38 L37 36" stroke="#6E4427" strokeWidth="3" strokeLinecap="round" />
            <path d="M57 38 L47 36" stroke="#6E4427" strokeWidth="3" strokeLinecap="round" />
            <KingCrown
              gem={palette.gem}
              className={`${styles.partBottom} ${styles.laughCrown}`}
            />
          </g>
          {/* Floating laugh sparkles */}
          <g className={`${styles.part} ${styles.laughSpark}`}>
            <path d="M12 22 L14 17 L16 22 L21 24 L16 26 L14 31 L12 26 L7 24 Z" fill="#F7C948" stroke="#15141D" strokeWidth="1.4" />
            <path d="M71 19 L72.5 15 L74 19 L78 20.5 L74 22 L72.5 26 L71 22 L67 20.5 Z" fill="#6741FF" stroke="#15141D" strokeWidth="1.4" />
          </g>
        </>
      )}

      {id === "thumbsup" && (
        <>
          <g className={`${styles.partBottom} ${styles.thumbHead}`}>
            <KingFaceBase />
            <KingBeard y={56} />
            {/* Warm grin */}
            <path
              d="M35 55 Q42 62 49 55 Z"
              fill="#FFFFFF"
              stroke="#15141D"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Bright approving eyes (one cheeky wink) */}
            <circle cx="33" cy="44" r="3.4" fill="#15141D" />
            <circle cx="34" cy="42.8" r="1.2" fill="#FFFFFF" />
            <path
              d="M46 44 Q51 40 56 44"
              fill="none"
              stroke="#15141D"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <KingCrown gem={palette.gem} />
          </g>
          {/* Starburst behind thumb */}
          <circle
            cx="65"
            cy="55"
            r="11"
            fill="none"
            stroke="#F7C948"
            strokeWidth="3"
            strokeDasharray="4 4"
            className={`${styles.part} ${styles.thumbBurst}`}
          />
          {/* Giant snapping golden thumbs-up */}
          <g className={`${styles.partBottom} ${styles.thumbHand}`}>
            <path
              d="M54 57 C54 53 57 52 60 52 L61 45 C61 41 67 41 67 46 L66 52 L72 52 C75 52 76 55 75 57 C76 59 75 62 73 63 C74 65 73 68 70 68 L57 68 C54 68 54 65 54 63 Z"
              fill="#FFD2A8"
              stroke="#15141D"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <rect
              x="47"
              y="54"
              width="8"
              height="15"
              rx="3"
              fill={palette.tunic}
              stroke="#15141D"
              strokeWidth="2.6"
            />
          </g>
        </>
      )}

      {id === "cry" && (
        <>
          <g className={`${styles.partBottom} ${styles.cryHead}`}>
            <KingFaceBase />
            {/* Waterfall tear streams */}
            <rect
              x="27"
              y="47"
              width="8"
              height="24"
              rx="4"
              fill="#4BD4FF"
              stroke="#15141D"
              strokeWidth="2"
              className={`${styles.part} ${styles.tearStream}`}
            />
            <rect
              x="49"
              y="47"
              width="8"
              height="24"
              rx="4"
              fill="#4BD4FF"
              stroke="#15141D"
              strokeWidth="2"
              className={`${styles.part} ${styles.tearStream}`}
            />
            <KingBeard y={57} />
            {/* Wobbly crying frown */}
            <path
              d="M34 61 Q42 53 50 61 Z"
              fill="#5D1628"
              stroke="#15141D"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Sad watery eyes */}
            <ellipse cx="32" cy="45" rx="4.5" ry="3.8" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.4" />
            <ellipse cx="52" cy="45" rx="4.5" ry="3.8" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.4" />
            <circle cx="32" cy="46" r="2" fill="#15141D" />
            <circle cx="52" cy="46" r="2" fill="#15141D" />
            {/* Drooping sad brows */}
            <path d="M26 40 L36 37" stroke="#6E4427" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M58 40 L48 37" stroke="#6E4427" strokeWidth="3.2" strokeLinecap="round" />
            <KingCrown gem={palette.gem} />
          </g>
          {/* Flying teardrop particles */}
          <path
            d="M23 48 C19 52 19 57 23 57 C27 57 27 52 23 48 Z"
            fill="#69E2FF"
            stroke="#15141D"
            strokeWidth="2"
            className={`${styles.part} ${styles.tearLeft}`}
          />
          <path
            d="M61 48 C57 52 57 57 61 57 C65 57 65 52 61 48 Z"
            fill="#69E2FF"
            stroke="#15141D"
            strokeWidth="2"
            className={`${styles.part} ${styles.tearRight}`}
          />
        </>
      )}

      {id === "angry" && (
        <>
          {/* Twin steam puffs shooting outward */}
          <g className={`${styles.part} ${styles.steamLeft}`}>
            <circle cx="13" cy="44" r="6" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.2" />
            <circle cx="8" cy="40" r="4" fill="#FFFFFF" stroke="#15141D" strokeWidth="2" />
          </g>
          <g className={`${styles.part} ${styles.steamRight}`}>
            <circle cx="71" cy="44" r="6" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.2" />
            <circle cx="76" cy="40" r="4" fill="#FFFFFF" stroke="#15141D" strokeWidth="2" />
          </g>
          <g className={`${styles.part} ${styles.angryHead}`}>
            <KingFaceBase skin="#FF8A7A" />
            <KingBeard y={57} />
            {/* Gritted shouting teeth */}
            <rect
              x="32"
              y="54"
              width="20"
              height="8"
              rx="3"
              fill="#FFFFFF"
              stroke="#15141D"
              strokeWidth="2.5"
            />
            <path d="M38 54 V62 M46 54 V62" stroke="#15141D" strokeWidth="1.8" />
            {/* Furious eyes */}
            <circle cx="32" cy="46" r="3" fill="#15141D" />
            <circle cx="52" cy="46" r="3" fill="#15141D" />
            {/* Slammed V-brows */}
            <path d="M25 38 L39 45" stroke="#4D1910" strokeWidth="4.4" strokeLinecap="round" />
            <path d="M59 38 L45 45" stroke="#4D1910" strokeWidth="4.4" strokeLinecap="round" />
            <KingCrown gem="#FF3B5C" />
            {/* Popping comic anger vein */}
            <g className={`${styles.part} ${styles.angryVein}`}>
              <path
                d="M62 29 L65 32 L68 29 M62 38 L65 35 L68 38 M60 31 L63 33.5 L60 36 M70 31 L67 33.5 L70 36"
                fill="none"
                stroke="#E51937"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </>
      )}

      {id === "wow" && (
        <>
          {/* Surprise speed lines */}
          <g className={`${styles.part} ${styles.wowRays}`} stroke="#F7C948" strokeWidth="3" strokeLinecap="round">
            <line x1="10" y1="22" x2="18" y2="27" />
            <line x1="74" y1="22" x2="66" y2="27" />
            <line x1="8" y1="36" x2="15" y2="37" />
            <line x1="76" y1="36" x2="69" y2="37" />
          </g>
          <g className={`${styles.partBottom} ${styles.wowHead}`}>
            <KingFaceBase />
            <KingBeard y={58} wide />
            {/* Tall shocked O mouth */}
            <ellipse
              cx="42"
              cy="59"
              rx="6.2"
              ry="7.8"
              fill="#6E1226"
              stroke="#15141D"
              strokeWidth="2.6"
            />
            {/* Giant widening eyes */}
            <circle cx="32" cy="44" r="5.6" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.6" />
            <circle cx="52" cy="44" r="5.6" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.6" />
            <circle cx="32" cy="44" r="2.2" fill="#15141D" />
            <circle cx="52" cy="44" r="2.2" fill="#15141D" />
            {/* High surprised brows */}
            <path d="M27 36 Q32 32 37 36" fill="none" stroke="#6E4427" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M47 36 Q52 32 57 36" fill="none" stroke="#6E4427" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          {/* Levitating popped crown */}
          <KingCrown
            gem={palette.gem}
            className={`${styles.partBottom} ${styles.wowCrown}`}
          />
        </>
      )}

      {id === "sweat" && (
        <>
          <g className={`${styles.part} ${styles.sweatHead}`}>
            <KingFaceBase />
            <KingBeard y={56} />
            {/* Tense crooked grimace */}
            <path
              d="M34 57 Q42 54 50 58"
              fill="none"
              stroke="#15141D"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Eyes with darting pupils */}
            <circle cx="32" cy="44" r="4.8" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.4" />
            <circle cx="52" cy="44" r="4.8" fill="#FFFFFF" stroke="#15141D" strokeWidth="2.4" />
            <g className={`${styles.part} ${styles.sweatPupils}`}>
              <circle cx="33" cy="44" r="2.2" fill="#15141D" />
              <circle cx="53" cy="44" r="2.2" fill="#15141D" />
            </g>
            {/* Uneven worried brows */}
            <path d="M26 38 L37 36" stroke="#6E4427" strokeWidth="3" strokeLinecap="round" />
            <path d="M47 36 L58 39" stroke="#6E4427" strokeWidth="3" strokeLinecap="round" />
            <KingCrown gem={palette.gem} />
            {/* Oversized glossy sweat drop */}
            <g className={`${styles.part} ${styles.sweatDrop}`}>
              <path
                d="M62 34 C57 41 57 47 62 47 C67 47 67 41 62 34 Z"
                fill="#4BD4FF"
                stroke="#15141D"
                strokeWidth="2.4"
              />
              <ellipse cx="60.5" cy="41.5" rx="1.4" ry="2.2" fill="#FFFFFF" opacity="0.85" />
            </g>
          </g>
        </>
      )}

      {id === "think" && (
        <>
          <g className={`${styles.partBottom} ${styles.thinkHead}`}>
            <KingFaceBase />
            <KingBeard y={56} />
            {/* Thoughtful flat-smirk mouth */}
            <path
              d="M37 56 Q44 55 49 53"
              fill="none"
              stroke="#15141D"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Upward squinting eyes */}
            <circle cx="32" cy="44" r="3.2" fill="#15141D" />
            <circle cx="52" cy="43" r="3.6" fill="#15141D" />
            <circle cx="33" cy="43" r="1.1" fill="#FFFFFF" />
            <circle cx="53" cy="42" r="1.2" fill="#FFFFFF" />
            {/* One raised, one flat brow */}
            <path d="M27 38 L37 39" stroke="#6E4427" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M46 37 Q52 32 58 36" fill="none" stroke="#6E4427" strokeWidth="3.2" strokeLinecap="round" />
            <KingCrown gem={palette.gem} />
            {/* Hand resting on chin */}
            <path
              d="M34 72 C34 65 40 62 46 64 C51 66 50 74 44 75 Z"
              fill="#FFD2A8"
              stroke="#15141D"
              strokeWidth="2.8"
            />
          </g>
          {/* Floating comic question mark */}
          <text
            x="66"
            y="30"
            fontSize="20"
            fontWeight="900"
            fill="#F7C948"
            stroke="#15141D"
            strokeWidth="3.5"
            paintOrder="stroke"
            className={`${styles.part} ${styles.thinkQ}`}
          >
            ?
          </text>
        </>
      )}

      {id === "crown" && (
        <>
          <g className={`${styles.partBottom} ${styles.coolHead}`}>
            <KingFaceBase />
            <KingBeard y={56} />
            {/* Smug confident smirk */}
            <path
              d="M36 56 Q44 61 52 54"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M36 56 Q44 61 52 54"
              fill="none"
              stroke="#15141D"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Cool dropping sunglasses */}
            <g className={`${styles.part} ${styles.shades}`}>
              <rect x="21" y="40" width="18" height="11" rx="3.5" fill="#15141D" stroke="#0B0A10" strokeWidth="2" />
              <rect x="45" y="40" width="18" height="11" rx="3.5" fill="#15141D" stroke="#0B0A10" strokeWidth="2" />
              <line x1="39" y1="44" x2="45" y2="44" stroke="#15141D" strokeWidth="3.5" />
              <path d="M24 49 L31 42 M48 49 L55 42" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
            </g>
            <KingCrown gem="#FFD700" />
          </g>
          {/* Golden victory glints */}
          <path
            d="M14 16 L16 10 L18 16 L24 18 L18 20 L16 26 L14 20 L8 18 Z"
            fill="#F7C948"
            stroke="#15141D"
            strokeWidth="1.4"
            className={`${styles.part} ${styles.crownGlint}`}
          />
          <path
            d="M69 24 L70.5 20 L72 24 L76 25.5 L72 27 L70.5 31 L69 27 L65 25.5 Z"
            fill="#23D77B"
            stroke="#15141D"
            strokeWidth="1.4"
            className={`${styles.part} ${styles.crownGlint}`}
          />
        </>
      )}
    </svg>
  );
}

export function EmoteBubble({
  emote,
  placement,
  senderName,
}: {
  emote: ActiveEmote | null;
  placement: "top" | "bottom";
  senderName: string;
}) {
  const reduced = useEffectiveReducedMotion();
  const parsed = emote ? parseEmoteText(emote.text) : null;
  const origin =
    placement === "top" ? "22px -8px" : "22px calc(100% + 8px)";

  return (
    <div className={styles.bubbleWrap} data-placement={placement}>
      <AnimatePresence mode="wait">
        {emote && parsed && (
          <motion.div
            key={emote.id}
            role="status"
            aria-live="polite"
            aria-label={
              parsed.kind === "animated"
                ? `${senderName} reacted: ${parsed.meta.label}`
                : `${senderName} said: ${parsed.text}`
            }
            style={{ transformOrigin: origin }}
            initial={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.25,
                    rotate: placement === "top" ? -10 : 10,
                    y: placement === "top" ? -10 : 10,
                  }
            }
            animate={
              reduced
                ? { opacity: 1 }
                : {
                    opacity: 1,
                    scale: [0.25, 1.18, 0.94, 1],
                    rotate: placement === "top" ? [-10, 4, -2, 0] : [10, -4, 2, 0],
                    y: 0,
                  }
            }
            exit={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: [1, 1.08, 0.3],
                    y: placement === "top" ? -6 : 6,
                  }
            }
            transition={
              reduced
                ? { duration: 0.14, ease: "easeOut" }
                : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {parsed.kind === "animated" ? (
              <div className={styles.bubble} data-side={emote.from}>
                {!reduced && (
                  <motion.span
                    className={styles.burstRing}
                    initial={{ opacity: 0.95, scale: 0.72 }}
                    animate={{ opacity: 0, scale: 1.38 }}
                    transition={{ duration: 0.48, ease: "easeOut" }}
                  />
                )}
                <span className={styles.bubbleTail} aria-hidden="true" />
                <RoyalEmoteArt
                  id={parsed.meta.id}
                  side={emote.from}
                  animate={!reduced}
                />
                <span className={styles.bubbleCaption} aria-hidden="true">
                  {parsed.meta.caption}
                </span>
              </div>
            ) : (
              <div className={styles.textBubble} data-side={emote.from}>
                <span className={styles.bubbleTail} aria-hidden="true" />
                {parsed.text}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const RING_R = 18;
const RING_C = 2 * Math.PI * RING_R;

export function EmoteTrigger({
  open,
  muted,
  cooldownProgress,
  onToggle,
}: {
  open: boolean;
  muted: boolean;
  /** 0 = ready, 1 = full cooldown remaining */
  cooldownProgress: number;
  onToggle: () => void;
}) {
  const clamped = Math.max(0, Math.min(1, cooldownProgress));
  return (
    <span className={styles.triggerWrap}>
      <button
        type="button"
        className={styles.trigger}
        data-emote-trigger="true"
        data-muted={muted}
        aria-label={
          muted
            ? "Reactions (opponent reactions muted)"
            : open
              ? "Close reactions"
              : "Send a reaction"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Reactions"
        onClick={onToggle}
      >
        <Smiley size={20} weight={open ? "fill" : "bold"} />
        {clamped > 0 && (
          <svg
            className={styles.cooldownRing}
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r={RING_R}
              strokeDasharray={RING_C}
              strokeDashoffset={RING_C * (1 - clamped)}
            />
          </svg>
        )}
        {muted && <span className={styles.muteDot} aria-hidden="true" />}
      </button>
    </span>
  );
}

export function EmoteTray({
  open,
  side,
  placement,
  finished = false,
  muted,
  cooldownMs,
  onToggleMute,
  onSend,
  onClose,
}: {
  open: boolean;
  side: "w" | "b";
  placement: "top" | "bottom";
  finished?: boolean;
  muted: boolean;
  cooldownMs: number;
  onToggleMute: () => void;
  onSend: (payload: string) => void;
  onClose: () => void;
}) {
  const visibleTaunts = finished
    ? QUICK_TAUNTS.filter((t) => t !== "Good luck!")
    : QUICK_TAUNTS.filter((t) => t !== "Rematch?");
  const reduced = useEffectiveReducedMotion();
  const trayRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<EmoteId | null>(null);
  const coolingDown = cooldownMs > 0;

  useEffect(() => {
    if (!open) {
      setHovered(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (trayRef.current?.contains(target)) return;
      if (target.closest('[data-emote-trigger="true"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={trayRef}
          role="dialog"
          aria-label="Send a reaction"
          className={styles.tray}
          data-placement={placement}
          data-emote-open="true"
          initial={
            reduced
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  scale: 0.86,
                  y: placement === "bottom" ? 10 : -10,
                }
          }
          animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={
            reduced
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  scale: 0.9,
                  y: placement === "bottom" ? 8 : -8,
                }
          }
          transition={
            reduced
              ? { duration: 0.12 }
              : { type: "spring", stiffness: 520, damping: 32, mass: 0.7 }
          }
        >
          <div className={styles.trayHead}>
            <span className={styles.trayTitle}>
              <Sparkle size={14} weight="fill" color="#F7C948" />
              Reactions
              {coolingDown && (
                <span className={styles.trayCooldown}>
                  {(cooldownMs / 1000).toFixed(1)}s
                </span>
              )}
            </span>
            <button
              type="button"
              className={styles.muteBtn}
              aria-pressed={muted}
              aria-label={
                muted ? "Unmute opponent reactions" : "Mute opponent reactions"
              }
              onClick={onToggleMute}
            >
              {muted ? (
                <>
                  <SpeakerSlash size={14} weight="bold" />
                  Muted
                </>
              ) : (
                <>
                  <SpeakerHigh size={14} weight="bold" />
                  Mute
                </>
              )}
            </button>
          </div>

          <div className={styles.grid}>
            {ANIMATED_EMOTES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.tile}
                disabled={coolingDown}
                aria-label={item.ariaLabel}
                title={item.label}
                onMouseEnter={() => setHovered(item.id)}
                onMouseLeave={() => setHovered((cur) => (cur === item.id ? null : cur))}
                onFocus={() => setHovered(item.id)}
                onBlur={() => setHovered((cur) => (cur === item.id ? null : cur))}
                onClick={() => onSend(item.payload)}
              >
                <span className={styles.tileArt} data-side={side}>
                  <RoyalEmoteArt
                    id={item.id}
                    side={side}
                    animate={!reduced && hovered === item.id}
                  />
                </span>
                <span className={styles.tileLabel}>{item.caption}</span>
              </button>
            ))}
          </div>

          <div className={styles.taunts}>
            {visibleTaunts.map((taunt) => (
              <button
                key={taunt}
                type="button"
                className={styles.tauntBtn}
                disabled={coolingDown}
                onClick={() => onSend(taunt)}
              >
                {taunt}
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
