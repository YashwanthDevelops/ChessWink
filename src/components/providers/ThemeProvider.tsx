"use client";
import { useEffect, useState } from "react";
import { MotionConfig, useReducedMotion } from "motion/react";
import { useDesignStore } from "@/store/useDesignStore";
import { localDay } from "@/lib/game";
export function useEffectiveReducedMotion() {
  const os = useReducedMotion();
  const speed = useDesignStore((s) => s.speed);
  return Boolean(os) || speed === "Reduced";
}
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useDesignStore((s) => s.boardTheme);
  const reduced = useEffectiveReducedMotion();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.resolve(useDesignStore.persist.rehydrate()).finally(() =>
      setReady(true),
    );
    const check = () => {
      const state = useDesignStore.getState();
      if (localDay() !== state.day) state.refresh();
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.boardTheme = theme;
    document.documentElement.dataset.reduceMotion = String(reduced);
  }, [theme, reduced]);
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      {ready ? (
        children
      ) : (
        <main className="loading px-6">
          <h1 className="text-2xl font-extrabold">ChessWink</h1>
          <p className="text-sm text-neutral-400">
            Play chess with friends or bots, solve daily puzzles and review your
            moves.
          </p>
        </main>
      )}
    </MotionConfig>
  );
}
