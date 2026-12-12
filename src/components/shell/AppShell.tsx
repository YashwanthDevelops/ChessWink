"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClockCounterClockwise,
  Crown,
  Fire,
  House,
  PuzzlePiece,
  Robot,
  SpeakerHigh,
  SpeakerSlash,
  UsersThree,
} from "@phosphor-icons/react";
import { PlayModal } from "@/components/shell/PlayModal";
import { BOARD_THEMES } from "@/lib/tokens";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { cn } from "@/lib/cn";

interface AppShellProps {
  children: React.ReactNode;
  /** Hide navigation dock during active matches for 100% distraction-free board focus */
  hideNav?: boolean;
}

export function AppShell({ children, hideNav = false }: AppShellProps) {
  const pathname = usePathname();
  const [playOpen, setPlayOpen] = React.useState(false);

  const boardTheme = useDesignStore((s) => s.boardTheme);
  const soundEnabled = useDesignStore((s) => s.soundEnabled);
  const streakDays = useDesignStore((s) => s.streakDays);
  const displayName = useDesignStore((s) => s.displayName);
  const botCrowns = useDesignStore((s) => s.botCrowns);
  const setBoardTheme = useDesignStore((s) => s.setBoardTheme);
  const setSoundEnabled = useDesignStore((s) => s.setSoundEnabled);

  const crownCount = Object.keys(botCrowns).length;
  const currentLevel = Math.max(1, crownCount + 1);

  if (hideNav) {
    return (
      <>
        {children}
        <PlayModal open={playOpen} onClose={() => setPlayOpen(false)} />
      </>
    );
  }

  const navItems = [
    { href: "/", label: "Home", icon: House },
    { href: "/bots", label: "Bots", icon: Robot },
    { href: "/friends", label: "Friends", icon: UsersThree },
    { href: "/puzzles", label: "Puzzles", icon: PuzzlePiece },
    { href: "/games", label: "Games", icon: ClockCounterClockwise },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#111111] text-white flex">
      {/* =================================================================
          DESKTOP FLOATING SIDE RAIL (>= lg) — Take Take Take Dark Pill DNA
         ================================================================= */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 z-30 w-[236px] flex-col justify-between p-4 border-r border-white/[0.06] bg-[#111111]">
        <div className="space-y-6">
          {/* Brand + Streak */}
          <div className="flex items-center justify-between px-2 pt-1">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus-ring rounded-xl"
            >
              <span className="flex size-9 items-center justify-center rounded-[12px] bg-[#5F04FF] text-white shadow-md">
                <Crown weight="fill" className="size-5" />
              </span>
              <span className="text-lg font-extrabold tracking-[-0.03em]">
                Tempo
              </span>
            </Link>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#17D674] font-mono tabular-nums">
              <Fire weight="fill" className="size-4" />
              <span>{streakDays}</span>
            </div>
          </div>

          {/* Prominent Take Take Take PLAY CTA */}
          <button
            type="button"
            onClick={() => {
              soundEngine.play("click");
              setPlayOpen(true);
            }}
            className="btn-tactile-primary focus-ring w-full h-12 rounded-[16px] text-sm font-black tracking-[0.06em] uppercase italic cursor-pointer"
          >
            PLAY
          </button>

          {/* Navigation Links */}
          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => soundEngine.play("click")}
                  className={cn(
                    "focus-ring flex items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-sm font-bold transition-colors",
                    active
                      ? "bg-[#2C2C31] text-white"
                      : "text-[#A6A6B2] hover:bg-white/[0.05] hover:text-white"
                  )}
                >
                  <Icon
                    weight={active ? "fill" : "bold"}
                    className="size-5 shrink-0"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Desktop Quick Preferences (Board Palette + Sound) */}
        <div className="space-y-3 rounded-[20px] bg-[#1C1C1F] p-3 border border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#8E8E9A] uppercase tracking-wider">
              Board Theme
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? "Mute sound" : "Unmute sound"}
              className="focus-ring flex size-7 items-center justify-center rounded-lg text-[#A6A6B2] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              {soundEnabled ? (
                <SpeakerHigh weight="bold" className="size-4" />
              ) : (
                <SpeakerSlash weight="bold" className="size-4" />
              )}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {BOARD_THEMES.map((t) => {
              const active = boardTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBoardTheme(t.id)}
                  title={t.name}
                  className={cn(
                    "focus-ring flex flex-col items-center gap-1 rounded-[10px] p-1 cursor-pointer border transition-colors",
                    active
                      ? "border-[#6741FF] bg-white/10"
                      : "border-transparent hover:bg-white/5"
                  )}
                >
                  <div className="grid grid-cols-2 grid-rows-2 size-6 rounded-[4px] overflow-hidden">
                    <span style={{ backgroundColor: t.lightSwatch }} />
                    <span style={{ backgroundColor: t.darkSwatch }} />
                    <span style={{ backgroundColor: t.darkSwatch }} />
                    <span style={{ backgroundColor: t.lightSwatch }} />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-white/[0.06] text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#B3B5FF] text-[11px] font-extrabold text-[#180B3D]">
                {(displayName[0] ?? "Y").toUpperCase()}
              </span>
              <span className="font-semibold text-white truncate">
                {displayName}
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#17D674]">
              Lvl {currentLevel}
            </span>
          </div>
        </div>
      </aside>

      {/* =================================================================
          MAIN CONTENT AREA (Responsive desktop offset + mobile dock clearance)
         ================================================================= */}
      <main className="flex-1 lg:pl-[236px] pb-28 lg:pb-10 min-w-0">
        {children}
      </main>

      {/* =================================================================
          MOBILE FLOATING BOTTOM PILL DOCK (< lg) — EXACT TAKE TAKE TAKE!
         ================================================================= */}
      <div className="lg:hidden fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 pointer-events-none">
        <nav
          aria-label="Mobile navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full bg-[#222222]/95 backdrop-blur-md p-1.5"
          style={{ boxShadow: "var(--shadow-dock)" }}
        >
          {/* Home */}
          <Link
            href="/"
            onClick={() => soundEngine.play("click")}
            className={cn(
              "focus-ring flex flex-col items-center justify-center w-[62px] h-[52px] rounded-full transition-colors",
              pathname === "/"
                ? "bg-[#38383C] text-white"
                : "text-[#A6A6B2] hover:text-white"
            )}
          >
            <House weight={pathname === "/" ? "fill" : "bold"} className="size-5" />
            <span className="text-[10px] font-bold mt-0.5">Home</span>
          </Link>

          {/* Bots */}
          <Link
            href="/bots"
            onClick={() => soundEngine.play("click")}
            className={cn(
              "focus-ring flex flex-col items-center justify-center w-[62px] h-[52px] rounded-full transition-colors",
              pathname.startsWith("/bots")
                ? "bg-[#38383C] text-white"
                : "text-[#A6A6B2] hover:text-white"
            )}
          >
            <Robot
              weight={pathname.startsWith("/bots") ? "fill" : "bold"}
              className="size-5"
            />
            <span className="text-[10px] font-bold mt-0.5">Bots</span>
          </Link>

          {/* Exact Take Take Take Centerpiece Electric-Violet PLAY Tile */}
          <button
            type="button"
            onClick={() => {
              soundEngine.play("click");
              setPlayOpen(true);
            }}
            className="focus-ring mx-0.5 flex items-center justify-center w-[68px] h-[54px] rounded-[18px] bg-[#5F04FF] hover:bg-[#6E20FF] active:scale-95 text-white font-black italic tracking-[0.04em] text-[13px] shadow-lg cursor-pointer transition-transform"
          >
            PLAY
          </button>

          {/* Friends */}
          <Link
            href="/friends"
            onClick={() => soundEngine.play("click")}
            className={cn(
              "focus-ring flex flex-col items-center justify-center w-[62px] h-[52px] rounded-full transition-colors",
              pathname.startsWith("/friends")
                ? "bg-[#38383C] text-white"
                : "text-[#A6A6B2] hover:text-white"
            )}
          >
            <UsersThree
              weight={pathname.startsWith("/friends") ? "fill" : "bold"}
              className="size-5"
            />
            <span className="text-[10px] font-bold mt-0.5">Friends</span>
          </Link>

          {/* Games / You */}
          <Link
            href="/games"
            onClick={() => soundEngine.play("click")}
            className={cn(
              "focus-ring flex flex-col items-center justify-center w-[62px] h-[52px] rounded-full transition-colors",
              pathname.startsWith("/games")
                ? "bg-[#38383C] text-white"
                : "text-[#A6A6B2] hover:text-white"
            )}
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-[#B3B5FF] text-[10px] font-extrabold text-[#180B3D]">
              {(displayName[0] ?? "Y").toUpperCase()}
            </span>
            <span className="text-[10px] font-bold mt-0.5">Games</span>
          </Link>
        </nav>
      </div>

      <PlayModal open={playOpen} onClose={() => setPlayOpen(false)} />
    </div>
  );
}
