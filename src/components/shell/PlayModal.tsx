"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  CaretDown,
  Lightning,
  PuzzlePiece,
  Robot,
  SlidersHorizontal,
  Sparkle,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { TIME_PRESETS } from "@/lib/tokens";
import { EASE_DECISIVE } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";

interface PlayModalProps {
  open: boolean;
  onClose: () => void;
}

export function PlayModal({ open, onClose }: PlayModalProps) {
  const router = useRouter();
  const reduced = useEffectiveReducedMotion();
  const displayName = useDesignStore((s) => s.displayName);
  const [selectedTc, setSelectedTc] = React.useState("3+2");
  const [tcPickerOpen, setTcPickerOpen] = React.useState(false);
  const [quickMode, setQuickMode] = React.useState<"focus" | "coach">("focus");

  const preset =
    TIME_PRESETS.find((t) => t.id === selectedTc) ?? TIME_PRESETS[3];

  const go = (href: string) => {
    soundEngine.play("click");
    onClose();
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Play menu"
        >
          {/* Scrim */}
          <motion.button
            type="button"
            aria-label="Close play menu"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.1 : 0.2 }}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm cursor-pointer"
          />

          {/* Take Take Take Full-Screen Mobile / Centered Desktop Play Sheet (~250ms ease-out, zero bounce) */}
          <motion.div
            initial={reduced ? { opacity: 0 } : { y: "100%", opacity: 0.96 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: "100%", opacity: 0.96 }}
            transition={{ duration: reduced ? 0.12 : 0.25, ease: EASE_DECISIVE }}
            className="relative z-10 w-full max-w-[460px] max-h-[96dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[#111111] border border-white/10 px-4 pt-4 pb-6 shadow-2xl"
          >
            {/* Header */}
            <div className="relative flex items-center justify-center pb-5">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-white">
                Play
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="focus-ring absolute right-0 flex size-10 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X weight="bold" className="size-5" />
              </button>
            </div>

            {/* Exact Take Take Take 2x2 Ambient Glow Cards */}
            <div className="grid grid-cols-2 gap-3">
              {/* Puzzles */}
              <button
                type="button"
                onClick={() => go("/puzzles")}
                className="focus-ring group relative h-[156px] overflow-hidden rounded-[24px] bg-[#222224] p-4 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 88% 88%, rgba(103,65,255,0.28), transparent 62%)",
                }}
              >
                <div className="text-[17px] font-bold text-white leading-tight">
                  Puzzles
                </div>
                <div className="mt-1 text-xs font-medium text-[#A6A6B2]">
                  Tactics trainer
                </div>
                <div className="absolute bottom-3.5 right-3.5 flex size-14 items-center justify-center rounded-[14px] bg-[#5C44D9]/30 border border-[#ADAFE0]/25 text-[#C5C8FF] transition-transform group-hover:scale-105">
                  <PuzzlePiece weight="fill" className="size-8" />
                </div>
              </button>

              {/* Coach */}
              <button
                type="button"
                onClick={() => go("/play?bot=milo-250&mode=coach&side=w&tc=untimed")}
                className="focus-ring group relative h-[156px] overflow-hidden rounded-[24px] bg-[#222224] p-4 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 88% 88%, rgba(23,214,116,0.24), transparent 62%)",
                }}
              >
                <div className="text-[17px] font-bold text-white leading-tight">
                  Coach
                </div>
                <div className="mt-1 text-xs font-medium text-[#A6A6B2]">
                  Live review
                </div>
                <div className="absolute bottom-3.5 right-3.5 rotate-6 transition-transform group-hover:scale-105">
                  <BotAvatar
                    bg="#59D697"
                    eyeColor="#112218"
                    size="md"
                  />
                </div>
              </button>

              {/* Bots */}
              <button
                type="button"
                onClick={() => go("/bots")}
                className="focus-ring group relative h-[156px] overflow-hidden rounded-[24px] bg-[#222224] p-4 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 88% 88%, rgba(255,95,64,0.28), transparent 62%)",
                }}
              >
                <div className="text-[17px] font-bold text-white leading-tight">
                  Bots
                </div>
                <div className="mt-1 text-xs font-medium text-[#A6A6B2]">
                  250–2250 ELO
                </div>
                <div className="absolute bottom-3.5 right-3.5 transition-transform group-hover:scale-105">
                  <BotAvatar
                    bg="#FF5D42"
                    eyeColor="#1B0A07"
                    eyeStyle="angry"
                    size="md"
                  />
                </div>
              </button>

              {/* Friends (Zero Login) */}
              <button
                type="button"
                onClick={() => go("/friends")}
                className="focus-ring group relative h-[156px] overflow-hidden rounded-[24px] bg-[#222224] p-4 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 88% 88%, rgba(179,181,255,0.22), transparent 62%)",
                }}
              >
                <div className="text-[17px] font-bold text-white leading-tight">
                  Friends
                </div>
                <div className="mt-1 text-xs font-medium text-[#A6A6B2]">
                  Zero-login link
                </div>
                <div className="absolute bottom-3.5 right-3.5 flex size-12 items-center justify-center rounded-full bg-[#B3B5FF] font-extrabold text-lg text-[#180B3D] transition-transform group-hover:scale-105">
                  {(displayName[0] ?? "Y").toUpperCase()}
                </div>
              </button>
            </div>

            {/* Bottom Full-Width Quick Match Card (Take Take Take "Anyone" Geometry) */}
            <div className="mt-3 rounded-[24px] bg-[#222224] p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-extrabold tracking-[-0.02em] text-white">
                    Quick Match
                  </h3>
                  <p className="text-xs text-[#A6A6B2] mt-0.5">
                    {quickMode === "focus"
                      ? "Focus Mode · Summary hidden while playing"
                      : "Coach Mode · Live review while playing"}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#A6A6B2]">
                  <Sparkle weight="fill" className="size-3 text-[#17D674]" />
                  Free Premium
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Toggle Focus/Coach quick setting */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setQuickMode((m) => (m === "focus" ? "coach" : "focus"));
                  }}
                  aria-label="Toggle Focus or Coach mode"
                  title="Switch Focus vs Coach summary mode"
                  className="focus-ring flex size-[62px] shrink-0 items-center justify-center rounded-[18px] bg-[#313134] text-white hover:bg-[#3B3B40] cursor-pointer transition-colors"
                >
                  <SlidersHorizontal weight="bold" className="size-5" />
                </button>

                {/* Chunky Time Control Dropdown Pill */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setTcPickerOpen((v) => !v);
                  }}
                  className="focus-ring flex-1 h-[62px] flex items-center justify-between px-4 rounded-[18px] bg-[#313134] hover:bg-[#3B3B40] text-white font-bold cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-mono text-base tabular-nums">
                    <Lightning weight="fill" className="size-4 text-white" />
                    {preset.label}
                  </span>
                  <CaretDown
                    weight="bold"
                    className={`size-4 text-white/70 transition-transform ${
                      tcPickerOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              {tcPickerOpen && (
                <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                  {TIME_PRESETS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        soundEngine.play("click");
                        setSelectedTc(t.id);
                        setTcPickerOpen(false);
                      }}
                      className={`focus-ring rounded-[12px] py-2 font-mono text-xs font-bold cursor-pointer transition-colors ${
                        t.id === selectedTc
                          ? "bg-[#6741FF] text-white"
                          : "bg-[#2C2C30] text-[#C5C5D2] hover:bg-[#38383E]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Giant Take Take Take Electric Violet Start Button */}
              <button
                type="button"
                onClick={() =>
                  go(`/play?bot=tara-650&mode=${quickMode}&side=w&tc=${selectedTc}`)
                }
                className="btn-tactile-primary focus-ring w-full h-[58px] rounded-[18px] text-base font-extrabold tracking-[-0.01em] cursor-pointer"
              >
                Start
              </button>

              <div className="flex items-center justify-between text-[11px] text-[#8E8E9A] pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Robot weight="fill" className="size-3.5" />
                  Adaptive ELO Bot
                </span>
                <button
                  type="button"
                  onClick={() => go("/friends")}
                  className="inline-flex items-center gap-1 font-semibold text-[#C5C8FF] hover:underline cursor-pointer"
                >
                  <UsersThree weight="bold" className="size-3.5" />
                  Or challenge a friend →
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
