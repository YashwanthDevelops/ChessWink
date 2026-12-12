"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Crown,
  Eye,
  EyeSlash,
  Play,
  Shuffle,
  X,
} from "@phosphor-icons/react";
import { AppShell } from "@/components/shell/AppShell";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { BOT_ROSTER, TIME_PRESETS, type BotProfile } from "@/lib/tokens";
import { EASE_DECISIVE } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

const TIERS = [
  "All",
  "Beginner",
  "Casual",
  "Intermediate",
  "Advanced",
  "Master",
] as const;

export default function BotsPage() {
  const router = useRouter();
  const reduced = useEffectiveReducedMotion();
  const botCrowns = useDesignStore((s) => s.botCrowns);

  const [tierFilter, setTierFilter] = React.useState<(typeof TIERS)[number]>("All");
  const [selectedBot, setSelectedBot] = React.useState<BotProfile | null>(null);
  const [side, setSide] = React.useState<"w" | "b" | "random">("w");
  const [mode, setMode] = React.useState<"focus" | "coach">("focus");
  const [tc, setTc] = React.useState("untimed");

  const filtered =
    tierFilter === "All"
      ? BOT_ROSTER
      : BOT_ROSTER.filter((b) => b.tier === tierFilter);

  const handleStart = () => {
    if (!selectedBot) return;
    soundEngine.play("click");
    const resolvedSide =
      side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side;
    router.push(
      `/play?bot=${selectedBot.id}&side=${resolvedSide}&mode=${mode}&tc=${tc}`
    );
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Header */}
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-white">
            Bot ELO Ladder
          </h1>
          <p className="text-sm text-[#A6A6B2]">
            Choose a bot by rating. Win in Focus Mode (summary hidden) for a Gold Crown, or Coach Mode for a Silver Crown.
          </p>
        </header>

        {/* Tier Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TIERS.map((tier) => {
            const active = tierFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => {
                  soundEngine.play("click");
                  setTierFilter(tier);
                }}
                className={cn(
                  "focus-ring shrink-0 rounded-full px-4 py-2 text-xs font-bold cursor-pointer transition-colors",
                  active
                    ? "bg-[#6741FF] text-white"
                    : "bg-[#222222] text-[#A6A6B2] hover:bg-[#2C2C30] hover:text-white"
                )}
              >
                {tier}
              </button>
            );
          })}
        </div>

        {/* Clean Bot Table / Responsive Grid */}
        <div className="rounded-[24px] bg-[#222222] overflow-hidden divide-y divide-white/[0.06]">
          {filtered.map((bot) => {
            const crown = botCrowns[bot.id];
            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  soundEngine.play("click");
                  setSelectedBot(bot);
                }}
                className="focus-ring w-full flex items-center justify-between gap-4 px-4 sm:px-5 py-4 text-left hover:bg-white/[0.04] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <BotAvatar
                    bg={bot.avatarBg}
                    eyeColor={bot.avatarEye}
                    eyeStyle={bot.eyeStyle}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-white">
                        {bot.name}
                      </span>
                      <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#C5C8FF]">
                        {bot.elo} ELO
                      </span>
                      <span className="hidden sm:inline text-xs font-semibold text-[#8E8E9A]">
                        · {bot.tier}
                      </span>
                      {crown && (
                        <span
                          title={
                            crown === "gold"
                              ? "Gold Crown (Focus Mode Win)"
                              : "Silver Crown (Coach Mode Win)"
                          }
                        >
                          <Crown
                            weight="fill"
                            className="size-4 shrink-0"
                            style={{
                              color: crown === "gold" ? "#F5C04C" : "#C5C8D4",
                            }}
                          />
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-[#A6A6B2] truncate mt-0.5">
                      {bot.tagline}
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#313136] px-3.5 py-2 text-xs font-bold text-white">
                  <Play weight="fill" className="size-3" />
                  Play
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Take Take Take Blurred Pre-Game Setup Modal */}
      <AnimatePresence>
        {selectedBot && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Play ${selectedBot.name}`}
          >
            <motion.button
              type="button"
              aria-label="Close setup"
              onClick={() => setSelectedBot(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-md cursor-pointer"
            />

            <motion.div
              initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
              transition={{ duration: reduced ? 0.12 : 0.26, ease: EASE_DECISIVE }}
              className="relative z-10 w-full max-w-[430px] rounded-t-[28px] sm:rounded-[28px] bg-[#1E1E22] border border-white/10 p-5 sm:p-6 space-y-5 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedBot(null)}
                aria-label="Close"
                className="focus-ring absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-white/5 text-white/75 hover:text-white cursor-pointer"
              >
                <X weight="bold" className="size-4" />
              </button>

              {/* Bot Header */}
              <div className="flex items-center gap-4">
                <BotAvatar
                  bg={selectedBot.avatarBg}
                  eyeColor={selectedBot.avatarEye}
                  eyeStyle={selectedBot.eyeStyle}
                  size="lg"
                />
                <div className="min-w-0 pr-6">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-white">
                      {selectedBot.name}
                    </h2>
                    <span className="rounded-lg bg-[#6741FF]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#C5C8FF]">
                      {selectedBot.elo}
                    </span>
                  </div>
                  <p className="text-xs text-[#A6A6B2] mt-1 leading-relaxed">
                    {selectedBot.bio}
                  </p>
                </div>
              </div>

              {/* Match Summary Visibility Choice (Core User Feature!) */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#A6A6B2] uppercase tracking-wider">
                  Match Summary Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play("click");
                      setMode("focus");
                    }}
                    className={cn(
                      "focus-ring rounded-[16px] p-3 text-left border cursor-pointer transition-colors",
                      mode === "focus"
                        ? "bg-[#6741FF]/20 border-[#6741FF]"
                        : "bg-[#28282D] border-transparent hover:border-white/15"
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <EyeSlash weight="bold" className="size-4" />
                      <span>Focus</span>
                    </div>
                    <p className="text-[11px] text-[#A6A6B2] mt-1">
                      Hidden while playing · Gold Crown
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play("click");
                      setMode("coach");
                    }}
                    className={cn(
                      "focus-ring rounded-[16px] p-3 text-left border cursor-pointer transition-colors",
                      mode === "coach"
                        ? "bg-[#6741FF]/20 border-[#6741FF]"
                        : "bg-[#28282D] border-transparent hover:border-white/15"
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <Eye weight="bold" className="size-4 text-[#17D674]" />
                      <span>Coach</span>
                    </div>
                    <p className="text-[11px] text-[#A6A6B2] mt-1">
                      Show live review · Silver Crown
                    </p>
                  </button>
                </div>
              </div>

              {/* Side Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#A6A6B2] uppercase tracking-wider">
                  Play as
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["w", "White"],
                      ["random", "Random"],
                      ["b", "Black"],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        soundEngine.play("click");
                        setSide(val);
                      }}
                      className={cn(
                        "focus-ring flex items-center justify-center gap-1.5 h-10 rounded-[12px] text-xs font-bold border cursor-pointer transition-colors",
                        side === val
                          ? "bg-white text-[#141418] border-white"
                          : "bg-[#28282D] text-[#C5C5D2] border-transparent hover:border-white/15"
                      )}
                    >
                      {val === "random" && <Shuffle weight="bold" className="size-3.5" />}
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Control */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#A6A6B2] uppercase tracking-wider">
                  Clock
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {TIME_PRESETS.filter((t) =>
                    ["untimed", "3+2", "5+0", "10+0"].includes(t.id)
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        soundEngine.play("click");
                        setTc(t.id);
                      }}
                      className={cn(
                        "focus-ring h-9 rounded-[11px] font-mono text-xs font-bold cursor-pointer transition-colors",
                        tc === t.id
                          ? "bg-[#6741FF] text-white"
                          : "bg-[#28282D] text-[#A6A6B2] hover:text-white"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                onClick={handleStart}
                className="btn-tactile-primary focus-ring w-full h-13 rounded-[16px] text-base font-extrabold cursor-pointer"
              >
                Start game
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
