"use client";
import { useState } from "react";
import Link from "next/link";
import { Sheet } from "@/components/ui/Sheet";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { ChessPiece } from "@/components/chess/ChessPiece";
import { BOT_ROSTER, TIME_PRESETS } from "@/lib/tokens";
import { playUrl, type Mode } from "@/lib/game";
import { useDesignStore } from "@/store/useDesignStore";
import { ArrowRight, UsersThree } from "@phosphor-icons/react";
export function ModePicker({
  value,
  change,
}: {
  value: Mode;
  change: (v: Mode) => void;
}) {
  return (
    <div className="segments" role="group" aria-label="Playing mode">
      {(["focus", "coach"] as const).map((m) => (
        <button key={m} aria-pressed={value === m} onClick={() => change(m)}>
          {m === "focus" ? "Focus" : "Coach"}
        </button>
      ))}
    </div>
  );
}
export function PlayModal({ close }: { close: () => void }) {
  const [tc, setTc] = useState("3+2"),
    [mode, setMode] = useState<Mode>("focus");
  const s = useDesignStore(),
    bot = BOT_ROSTER.find((b) => !s.botCrowns[b.id]) ?? BOT_ROSTER[0];
  return (
    <Sheet title="Play" close={close}>
      {s.active && (
        <Link className="resume" href="/play?resume=1">
          Continue your game <ArrowRight />
        </Link>
      )}
      <div className="play-grid">
        <Link href="/puzzles">
          Puzzles<small>Train tactics</small>
          <ChessPiece piece="wN" className="size-14" />
        </Link>
        <Link href={playUrl(bot.id, "untimed", "coach")}>
          Coach<small>Learn as you play</small>
          <BotAvatar
            botId={bot.id}
            bg="#75d7b4"
            eyeColor="#122620"
            eyeStyle="wide"
            className="rotate-12"
          />
        </Link>
        <Link href="/bots">
          Bots<small>Choose a rival</small>
          <BotAvatar
            botId="klara-1950"
            bg="#ff795c"
            eyeColor="#301910"
            eyeStyle="angry"
          />
        </Link>
        <Link href="/friends">
          Friends<small>Invite or join</small>
          <UsersThree weight="fill" size={48} color="#c0b7ff" />
        </Link>
      </div>
      <h3>
        Quick game against {bot.name} · {bot.elo}
      </h3>
      <div className="setup" style={{ gap: 12, marginTop: 10 }}>
        <ModePicker value={mode} change={setMode} />
        <div className="time-grid" role="group" aria-label="Time control">
          {TIME_PRESETS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tc === t.id}
              onClick={() => setTc(t.id)}
            >
              <strong>{t.label}</strong>
              <small>{t.category}</small>
            </button>
          ))}
        </div>
      </div>
      <Link className="primary w-full mt-4" href={playUrl(bot.id, tc, mode)}>
        Start game <ArrowRight />
      </Link>
    </Sheet>
  );
}
