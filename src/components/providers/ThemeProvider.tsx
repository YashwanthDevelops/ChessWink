"use client";

import { useEffect } from "react";
import { MotionConfig, useReducedMotion } from "motion/react";
import { useDesignStore } from "@/store/useDesignStore";

export function useEffectiveReducedMotion(): boolean {
  const osReduced = useReducedMotion() ?? false;
  const manualReduced = useDesignStore((s) => s.reduceMotionPreview);
  return osReduced || manualReduced;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const boardTheme = useDesignStore((s) => s.boardTheme);
  const uiTheme = useDesignStore((s) => s.uiTheme);
  const reduceMotionPreview = useDesignStore((s) => s.reduceMotionPreview);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-board-theme", boardTheme);
    root.setAttribute("data-ui-theme", uiTheme);
    root.setAttribute(
      "data-reduce-motion",
      reduceMotionPreview ? "true" : "false"
    );
  }, [boardTheme, uiTheme, reduceMotionPreview]);

  return (
    <MotionConfig reducedMotion={reduceMotionPreview ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
