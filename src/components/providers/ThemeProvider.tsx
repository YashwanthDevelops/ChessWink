"use client";
import { useEffect, useState } from "react";
import { MotionConfig, useReducedMotion } from "motion/react";
import { useDesignStore } from "@/store/useDesignStore";
import { localDay } from "@/lib/game";
import { initNativeShell, isNativeApp } from "@/lib/native";
import { loadPuzzleBank } from "@/lib/puzzleBank";
import { ChessWinkLoading } from "@/components/shell/ChessWinkLoading";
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
    const bankWarmup = Promise.race([
      loadPuzzleBank(),
      new Promise((resolve) => setTimeout(resolve, 350)),
    ]);
    void Promise.all([
      Promise.resolve(useDesignStore.persist.rehydrate()),
      bankWarmup,
    ]).finally(() => setReady(true));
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
    const cleanupNative = initNativeShell();
    if (
      isNativeApp() ||
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return cleanupNative;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // The app remains usable if browser storage or service workers are disabled.
    });
    return cleanupNative;
  }, []);
  useEffect(() => {
    document.documentElement.dataset.boardTheme = theme;
    document.documentElement.dataset.reduceMotion = String(reduced);
  }, [theme, reduced]);
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      {ready ? (
        children
      ) : <ChessWinkLoading />}
    </MotionConfig>
  );
}
