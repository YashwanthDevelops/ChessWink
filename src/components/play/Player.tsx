"use client";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ClockPill } from "@/components/ui/ClockPill";
import { BotAvatar, type BotMood } from "@/components/chess/BotAvatar";
import { useDesignStore } from "@/store/useDesignStore";
import { ChessPiece } from "@/components/chess/ChessPiece";
import type { BotProfile } from "@/lib/tokens";
import type { Side } from "@/store/useDesignStore";
import type { PieceSymbol } from "chess.js";

export function Player({
  name,
  side,
  time,
  active,
  bot,
  mood,
  captured = [],
  advantage = 0,
  inc = 0,
  pulse = 0,
  chatBubble = null,
  overlay = null,
  action = null,
  elevated = false,
}: {
  name: string;
  side: Side;
  time?: number;
  active: boolean;
  bot?: BotProfile;
  mood?: BotMood;
  captured?: PieceSymbol[];
  advantage?: number;
  inc?: number;
  pulse?: number;
  chatBubble?: { id: string; text: string } | null;
  overlay?: ReactNode;
  action?: ReactNode;
  elevated?: boolean;
}) {
  const zen = useDesignStore((s) => s.zen);
  const trailingClock =
    time !== undefined ? (
      <ClockPill
        active={active}
        timeMs={time}
        incrementSec={inc}
        incrementPulseKey={pulse}
      />
    ) : active ? (
      <i className="turn-dot" />
    ) : null;

  return (
    <div className="player-row" data-elevated={elevated ? "true" : undefined}>
      {!zen && overlay}
      {zen ? (
        <strong>{side === "w" ? "White" : "Black"}</strong>
      ) : (
        <>
          {bot ? (
            <BotAvatar
              bg={bot.avatarBg}
              eyeColor={bot.avatarEye}
              eyeStyle={bot.eyeStyle}
              size="sm"
              mood={mood}
            />
          ) : (
            <span className="initial">{name[0]?.toUpperCase()}</span>
          )}
          <span className="player-ident">
            <strong>{name}</strong>
            {bot && <small>{bot.elo}</small>}
          </span>
          <AnimatePresence mode="wait">
            {chatBubble && (
              <motion.span
                key={chatBubble.id}
                className="player-chat-toast"
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, scale: 0.82, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {chatBubble.text}
              </motion.span>
            )}
          </AnimatePresence>
          <div className="material">
            {captured.map((type, i) => (
              <ChessPiece
                key={i}
                piece={
                  ((side === "w" ? "b" : "w") +
                    type.toUpperCase()) as import("@/components/chess/ChessPiece").PieceCode
                }
                className="size-5 shrink-0"
              />
            ))}
            {advantage > 0 && <small>+{advantage}</small>}
          </div>
        </>
      )}
      {!zen && action ? (
        <div className="player-end">
          {action}
          {trailingClock}
        </div>
      ) : (
        trailingClock
      )}
    </div>
  );
}
