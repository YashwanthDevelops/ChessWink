"use client";
import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  House,
  Robot,
  UsersThree,
  PuzzlePiece,
  ClockCounterClockwise,
  GearSix,
  Play,
  Fire,
} from "@phosphor-icons/react";
import { PlayModal } from "./PlayModal";
import { Settings } from "./Settings";
import { useDesignStore } from "@/store/useDesignStore";

const links = [
  ["/", "Home", House],
  ["/bots", "Bots", Robot],
  ["/puzzles", "Puzzles", PuzzlePiece],
  ["/friends", "Friends", UsersThree],
  ["/games", "Games", ClockCounterClockwise],
] as const;

export function Brand() {
  return (
    <Link href="/" prefetch className="brand" aria-label="ChessWink home">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className="brand-mark"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="36" height="36" rx="11" fill="#18181e" />
        <rect
          x="2.75"
          y="2.75"
          width="34.5"
          height="34.5"
          rx="10.25"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.4"
        />
        <circle
          cx="20"
          cy="20"
          r="9.5"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.25"
        />
        <circle cx="20" cy="10.5" r="2.7" fill="#ffffff" />
        <circle cx="28.23" cy="15.25" r="2.7" fill="#a78bfa" />
        <circle cx="28.23" cy="24.75" r="2.7" fill="#ffffff" />
        <circle cx="20" cy="29.5" r="2.7" fill="#a78bfa" />
        <circle cx="11.77" cy="24.75" r="2.7" fill="#ffffff" />
        <circle cx="11.77" cy="15.25" r="2.7" fill="#a78bfa" />
        <circle cx="20" cy="20" r="3.4" fill="#ffffff" />
      </svg>
      ChessWink
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState(""),
    path = usePathname(),
    s = useDesignStore();

  const play = (
    <button className="primary play-btn" onClick={() => setPanel("play")}>
      <Play weight="fill" />
      Play
    </button>
  );
  const prefs = (
    <button
      className="icon"
      aria-label="Settings"
      onClick={() => setPanel("settings")}
    >
      <GearSix weight="bold" />
    </button>
  );
  const nav = links.map(([href, label, Icon]) => (
    <Link
      href={href}
      key={href}
      prefetch
      aria-current={href === path ? "page" : undefined}
    >
      <Icon weight={href === path ? "fill" : "regular"} />
      {label}
    </Link>
  ));

  return (
    <div className="shell">
      <aside className="rail">
        <Brand />
        {play}
        <nav aria-label="Main">{nav}</nav>
        <footer>
          <span className="initial">
            {(s.displayName[0] || "G").toUpperCase()}
          </span>
          <strong>{s.displayName}</strong>
          {prefs}
        </footer>
      </aside>
      <main>
        <header className="mobile-head">
          <Brand />
          <div className="flex items-center gap-2">
            <span className="streak">
              <Fire weight="fill" />
              {s.streakDays}
            </span>
            {prefs}
          </div>
        </header>
        {children}
      </main>
      <nav className="dock" aria-label="Mobile">
        {nav[0]}
        {nav[1]}
        {play}
        {nav[3]}
        {nav[4]}
      </nav>
      {panel === "play" && <PlayModal close={() => setPanel("")} />}
      {panel === "settings" && <Settings close={() => setPanel("")} />}
    </div>
  );
}

function PersistentShellInner({ children }: { children: ReactNode }) {
  const path = usePathname();
  const params = useSearchParams();
  const isFullBleed =
    path.startsWith("/play") ||
    (path === "/games" && Boolean(params.get("review")));

  if (isFullBleed) return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}

/**
 * Mounted once in RootLayout so sidebar & mobile dock never remount
 * across tab navigations (/, /bots, /puzzles, /friends, /games).
 */
export function PersistentShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <PersistentShellInner>{children}</PersistentShellInner>
    </Suspense>
  );
}
