"use client";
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
}) {
  const zen = useDesignStore((s) => s.zen);
  return (
    <div className="player-row">
      {zen ? (
        <strong>{side === "w" ? "White" : "Black"}</strong>
      ) : (
        <>
          {bot ? (
            <BotAvatar
              botId={bot.id}
              bg={bot.avatarBg}
              eyeColor={bot.avatarEye}
              eyeStyle={bot.eyeStyle}
              size="sm"
              mood={mood}
            />
          ) : (
            <span className="initial">{name[0]?.toUpperCase()}</span>
          )}
          <span>
            <strong>{name}</strong>
            {bot && <small>{bot.elo}</small>}
          </span>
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
      {time !== undefined ? (
        <ClockPill
          active={active}
          timeMs={time}
          incrementSec={inc}
          incrementPulseKey={pulse}
        />
      ) : active ? (
        <i className="turn-dot" />
      ) : null}
    </div>
  );
}
