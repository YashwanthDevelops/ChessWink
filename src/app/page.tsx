"use client";

import * as React from "react";
import Link from "next/link";
import {
  CaretRight,
  ChartLineUp,
  Clock,
  Crown,
  Fire,
  Palette,
  PuzzlePiece,
  ShieldCheck,
  SpeakerHigh,
  SpeakerSlash,
  UsersThree,
} from "@phosphor-icons/react";
import { AppShell } from "@/components/shell/AppShell";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { BOARD_THEMES, BOT_ROSTER } from "@/lib/tokens";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";

function GoalRing({
  current,
  target,
  title,
  subtitle,
  href,
}: {
  current: number;
  target: number;
  title: string;
  subtitle: string;
  href: string;
}) {
  const pct = Math.min(1, current / Math.max(1, target));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);

  return (
    <Link
      href={href}
      onClick={() => soundEngine.play("click")}
      className="focus-ring flex flex-col items-center justify-between rounded-[24px] bg-[#222222] p-4 min-h-[164px] hover:bg-[#28282B] transition-colors"
    >
      <div className="relative size-[82px] flex items-center justify-center">
        <svg viewBox="0 0 84 84" className="size-full -rotate-90">
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="rgba(23, 214, 116, 0.16)"
            strokeWidth="6"
          />
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="#17D674"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute font-mono text-base font-extrabold tabular-nums text-white">
          {Math.min(current, target)}/{target}
        </span>
      </div>
      <div className="text-center mt-2">
        <div className="text-xs font-bold text-white">{title}</div>
        <div className="text-[11px] font-medium text-[#8E8E9A]">{subtitle}</div>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const {
    boardTheme,
    soundEnabled,
    streakDays,
    puzzlesSolvedToday,
    gamesPlayedThisWeek,
    botCrowns,
    savedGames,
    setBoardTheme,
    setSoundEnabled,
  } = useDesignStore();

  const [paletteOpen, setPaletteOpen] = React.useState(false);

  const nextBot =
    BOT_ROSTER.find((b) => !botCrowns[b.id]) ?? BOT_ROSTER[BOT_ROSTER.length - 1];
  const crownCount = Object.keys(botCrowns).length;
  const currentLevel = Math.max(1, crownCount + 1);
  const latestGame = savedGames[0] ?? null;

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 pt-4 sm:pt-7 space-y-6">
        {/* Top Mobile/Desktop Status Bar (Exact Take Take Take minimal top row) */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-[#17D674] font-mono text-sm font-extrabold tabular-nums">
              <ShieldCheck weight="bold" className="size-5" />
              <span>{currentLevel}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#17D674] font-mono text-sm font-extrabold tabular-nums">
              <Fire weight="fill" className="size-5" />
              <span>{streakDays}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.play("click");
                setPaletteOpen((v) => !v);
              }}
              aria-label="Switch board palette"
              className="focus-ring flex size-10 items-center justify-center rounded-full bg-[#222222] text-white/85 hover:text-white hover:bg-[#2E2E32] cursor-pointer transition-colors"
            >
              <Palette weight="bold" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? "Mute sounds" : "Enable sounds"}
              className="focus-ring flex size-10 items-center justify-center rounded-full bg-[#222222] text-white/85 hover:text-white hover:bg-[#2E2E32] cursor-pointer transition-colors"
            >
              {soundEnabled ? (
                <SpeakerHigh weight="bold" className="size-5" />
              ) : (
                <SpeakerSlash weight="bold" className="size-5" />
              )}
            </button>
          </div>
        </header>

        {/* Inline Board Theme Picker Pill (when tapped) */}
        {paletteOpen && (
          <div className="rounded-[22px] bg-[#222222] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BOARD_THEMES.map((t) => {
              const active = boardTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBoardTheme(t.id)}
                  className={`focus-ring flex items-center gap-2.5 rounded-[14px] p-2.5 text-left cursor-pointer border transition-colors ${
                    active
                      ? "bg-[#2F2F35] border-[#6741FF]"
                      : "bg-[#1A1A1D] border-transparent hover:border-white/15"
                  }`}
                >
                  <div className="grid grid-cols-2 grid-rows-2 size-8 shrink-0 rounded-[6px] overflow-hidden">
                    <span style={{ backgroundColor: t.lightSwatch }} />
                    <span style={{ backgroundColor: t.darkSwatch }} />
                    <span style={{ backgroundColor: t.darkSwatch }} />
                    <span style={{ backgroundColor: t.lightSwatch }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {t.shortName}
                    </div>
                    <div className="text-[10px] text-[#8E8E9A] truncate">
                      {t.id === "taketake" ? "Default" : "Board"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Exact Take Take Take Top Goal Cards Row */}
        <section className="grid grid-cols-3 gap-3">
          <GoalRing
            current={puzzlesSolvedToday}
            target={5}
            title="Puzzle goal"
            subtitle="Today"
            href="/puzzles"
          />
          <GoalRing
            current={gamesPlayedThisWeek}
            target={3}
            title="Match goal"
            subtitle="Weekly"
            href="/bots"
          />
          {/* Featured Vibrant Daily Puzzle Tile (Take Take Take Advent tile vibe) */}
          <Link
            href="/puzzles"
            onClick={() => soundEngine.play("click")}
            className="focus-ring relative flex flex-col items-center justify-between overflow-hidden rounded-[24px] p-4 min-h-[164px] text-center transition-transform active:scale-[0.98]"
            style={{
              background:
                "linear-gradient(150deg, #5F04FF 0%, #8E2DE2 54%, #D9466E 100%)",
            }}
          >
            <div className="flex size-14 items-center justify-center rounded-[18px] bg-white/18 backdrop-blur-sm shadow-inner mt-1">
              <PuzzlePiece weight="fill" className="size-8 text-white" />
            </div>
            <div className="mt-2">
              <div className="text-xs font-extrabold text-white leading-tight">
                Daily tactic
              </div>
              <div className="text-[11px] font-semibold text-white/80">
                Free streak
              </div>
            </div>
          </Link>
        </section>

        {/* Exact Take Take Take "Your games" Card */}
        <section className="rounded-[24px] bg-[#222222] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold tracking-[-0.02em] text-white">
              Your games
            </h2>
            <Link
              href="/games"
              onClick={() => soundEngine.play("click")}
              className="focus-ring inline-flex items-center gap-1 text-sm font-semibold text-[#A6A6B2] hover:text-white transition-colors"
            >
              <span>All games</span>
              <CaretRight weight="bold" className="size-4" />
            </Link>
          </div>

          {/* Primary Active / Next Bot Challenge Row */}
          <Link
            href={`/play?bot=${nextBot.id}&mode=focus&side=w&tc=5+0`}
            onClick={() => soundEngine.play("click")}
            className="focus-ring flex items-center justify-between gap-3 rounded-[18px] p-2.5 -mx-2.5 hover:bg-white/[0.05] transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#B3B5FF]/20 text-[#B3B5FF]">
                <Clock weight="fill" className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-white truncate">
                    {nextBot.name}
                  </span>
                  <BotAvatar
                    bg={nextBot.avatarBg}
                    eyeColor={nextBot.avatarEye}
                    eyeStyle={nextBot.eyeStyle}
                    size="sm"
                    className="size-6 rounded-[6px]"
                  />
                </div>
                <div className="text-xs font-medium mt-0.5">
                  <span className="text-[#B3B5FF] font-semibold">Your turn</span>
                  <span className="text-[#8E8E9A]">
                    {" "}
                    · Level {nextBot.level} ({nextBot.elo} ELO)
                  </span>
                </div>
              </div>
            </div>
            <CaretRight weight="bold" className="size-4 text-[#8E8E9A] shrink-0" />
          </Link>

          {/* Latest Finished Game Summary Row (if any played) */}
          {latestGame && (
            <Link
              href={`/games?review=${latestGame.id}`}
              onClick={() => soundEngine.play("click")}
              className="focus-ring flex items-center justify-between gap-3 rounded-[18px] p-2.5 -mx-2.5 border-t border-white/[0.06] pt-3.5 hover:bg-white/[0.05] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#17D674]/15 text-[#17D674]">
                  <ChartLineUp weight="bold" className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    vs. {latestGame.opponentName} · {latestGame.openingName}
                  </div>
                  <div className="text-xs text-[#A6A6B2] font-mono tabular-nums mt-0.5">
                    {latestGame.result.toUpperCase()} · {latestGame.playerAccuracy}% accuracy
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white shrink-0">
                Summary
              </span>
            </Link>
          )}
        </section>

        {/* Quick-Start Cards (Desktop 2-col / Mobile stacked) */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-[-0.02em] text-white px-1">
            Jump right in
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Play with Friend (Zero Login) */}
            <Link
              href="/friends"
              onClick={() => soundEngine.play("click")}
              className="focus-ring group rounded-[24px] bg-[#222222] p-5 flex items-center justify-between gap-4 hover:bg-[#28282C] transition-colors"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 92% 85%, rgba(103,65,255,0.22), transparent 55%)",
              }}
            >
              <div className="space-y-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#6741FF]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#C5C8FF]">
                  No login required
                </span>
                <h3 className="text-lg font-extrabold text-white">
                  Play with a Friend
                </h3>
                <p className="text-xs text-[#A6A6B2] leading-relaxed">
                  Share a 6-character code or link with Chess.com clocks &amp; instant post-game summary.
                </p>
              </div>
              <div className="flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-[#6741FF] text-white shadow-lg transition-transform group-hover:scale-105">
                <UsersThree weight="fill" className="size-7" />
              </div>
            </Link>

            {/* Full Bot ELO Ladder */}
            <Link
              href="/bots"
              onClick={() => soundEngine.play("click")}
              className="focus-ring group rounded-[24px] bg-[#222222] p-5 flex items-center justify-between gap-4 hover:bg-[#28282C] transition-colors"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 92% 85%, rgba(23,214,116,0.18), transparent 55%)",
              }}
            >
              <div className="space-y-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#17D674]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#17D674]">
                  <Crown weight="fill" className="size-3" />
                  {crownCount}/{BOT_ROSTER.length} Crowns
                </span>
                <h3 className="text-lg font-extrabold text-white">
                  Bot ELO Ladder
                </h3>
                <p className="text-xs text-[#A6A6B2] leading-relaxed">
                  Climb from 250 to 2250 ELO in Focus Mode (Gold Crown) or Coach Mode (Silver Crown).
                </p>
              </div>
              <BotAvatar
                bg={nextBot.avatarBg}
                eyeColor={nextBot.avatarEye}
                eyeStyle={nextBot.eyeStyle}
                size="md"
                className="size-14 rounded-[18px] transition-transform group-hover:scale-105"
              />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
