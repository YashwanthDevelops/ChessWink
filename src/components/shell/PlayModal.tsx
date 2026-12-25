"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Sheet } from "@/components/ui/Sheet";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { ChessPiece } from "@/components/chess/ChessPiece";
import { BOT_ROSTER, TIME_PRESETS } from "@/lib/tokens";
import { isRecord } from "@/lib/api";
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
        <button
          type="button"
          key={m}
          aria-pressed={value === m}
          onClick={() => change(m)}
        >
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
  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(
        window.localStorage.getItem("chesswink-quick-start") ?? "{}",
      );
      if (!isRecord(parsed)) return;
      if (parsed.mode === "focus" || parsed.mode === "coach")
        setMode(parsed.mode);
      if (
        typeof parsed.tc === "string" &&
        TIME_PRESETS.some((preset) => preset.id === parsed.tc)
      ) {
        setTc(parsed.tc);
      }
    } catch {}
  }, []);
  function remember(next: { mode?: Mode; tc?: string }) {
    try {
      const parsed: unknown = JSON.parse(
        window.localStorage.getItem("chesswink-quick-start") ?? "{}",
      );
      const stored = isRecord(parsed) ? parsed : {};
      window.localStorage.setItem(
        "chesswink-quick-start",
        JSON.stringify({ ...stored, ...next }),
      );
    } catch {}
  }
  return (
    <Sheet title="Play" close={close}>
      {s.active && (
        <Link className="resume" href="/play?resume=1" onClick={close}>
          Continue your game <ArrowRight />
        </Link>
      )}
      <section className="quick-start-card">
        <div className="quick-start-copy">
          <BotAvatar
            bg={bot.avatarBg}
            eyeColor={bot.avatarEye}
            eyeStyle={bot.eyeStyle}
          />
          <div>
            <strong>Quick game</strong>
            <small>
              {bot.name} ·{" "}
              {TIME_PRESETS.find((t) => t.id === tc)?.label ?? tc} ·{" "}
              {mode === "coach" ? "Coach" : "Focus"}
            </small>
          </div>
        </div>
        <Link
          className="primary"
          href={playUrl(bot.id, tc, mode)}
          onClick={close}
        >
          Start playing <ArrowRight />
        </Link>
      </section>
      <details className="play-customize">
        <summary>Customize this game</summary>
        <div className="setup" style={{ gap: 12, marginTop: 12 }}>
          <ModePicker
            value={mode}
            change={(value) => {
              setMode(value);
              remember({ mode: value });
            }}
          />
          <div className="time-grid" role="group" aria-label="Time control">
            {TIME_PRESETS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tc === t.id}
                onClick={() => {
                  setTc(t.id);
                  remember({ tc: t.id });
                }}
              >
                <strong>{t.label}</strong>
                <small>{t.category}</small>
              </button>
            ))}
          </div>
        </div>
      </details>
      <div className="play-grid play-secondary">
        <Link href="/puzzles" onClick={close}>
          Puzzles<small>Train tactics</small>
          <ChessPiece piece="wN" className="size-14" />
        </Link>
        <Link href={playUrl(bot.id, "untimed", "coach")} onClick={close}>
          Coach<small>Learn as you play</small>
          <BotAvatar
            bg="#75d7b4"
            eyeColor="#122620"
            eyeStyle="wide"
            className="rotate-12"
          />
        </Link>
        <Link href="/bots" onClick={close}>
          Bots<small>Choose a rival</small>
          <BotAvatar bg="#ff795c" eyeColor="#301910" eyeStyle="angry" />
        </Link>
        <Link href="/friends" onClick={close}>
          Friends<small>Invite or join</small>
          <UsersThree weight="fill" size={48} color="#c0b7ff" />
        </Link>
      </div>
    </Sheet>
  );
}
