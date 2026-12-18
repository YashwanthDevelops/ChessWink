"use client";
import { Suspense, useEffect, useState, type ReactNode } from "react";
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
import { OnboardingTour } from "./OnboardingTour";
import { AnnouncementBanner } from "./AnnouncementBanner";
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
      <i aria-hidden="true">
        <b />
        <b />
      </i>
      ChessWink
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState(""),
    [tourOpen, setTourOpen] = useState(false),
    rawPath = usePathname(),
    path = rawPath !== "/" ? rawPath.replace(/\/+$/, "") : "/",
    s = useDesignStore();

  useEffect(() => {
    setPanel("");
  }, [path]);

  useEffect(() => {
    if (!s.hasSeenTour && !s.savedGames.length && !s.active && path === "/") {
      setTourOpen(true);
    }
  }, [s.hasSeenTour, s.savedGames.length, s.active, path]);

  const play = (
    <button
      type="button"
      className="primary play-btn"
      onClick={() => setPanel("play")}
    >
      <Play weight="fill" />
      Play
    </button>
  );
  const prefs = (
    <button
      type="button"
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
            <span
              className="streak"
              aria-label={`${s.streakDays} day streak`}
            >
              <Fire weight="fill" aria-hidden="true" />
              {s.streakDays}
            </span>
            {prefs}
          </div>
        </header>
        <AnnouncementBanner />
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
      {panel === "settings" && (
        <Settings
          close={() => setPanel("")}
          onReplayTour={() => {
            setPanel("");
            setTourOpen(true);
          }}
        />
      )}
      {tourOpen && (
        <OnboardingTour
          onDone={() => {
            setTourOpen(false);
            s.setHasSeenTour(true);
          }}
        />
      )}
    </div>
  );
}

function PersistentShellInner({ children }: { children: ReactNode }) {
  const rawPath = usePathname();
  const path = rawPath !== "/" ? rawPath.replace(/\/+$/, "") : "/";
  const params = useSearchParams();
  const isFullBleed =
    path.startsWith("/play") ||
    path.startsWith("/friends/room") ||
    path.startsWith("/admin") ||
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
