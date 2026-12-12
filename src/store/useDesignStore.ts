"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BoardThemeId, SummaryMode, UiThemeId } from "@/lib/tokens";
import { soundEngine } from "@/lib/sound";

export interface SavedGameRecord {
  id: string;
  createdAt: number;
  mode: "bot" | "friend";
  opponentName: string;
  opponentElo?: number;
  botId?: string;
  playerColor: "w" | "b";
  result: "win" | "loss" | "draw";
  termination: string;
  timeControlLabel: string;
  summaryModeUsed: "focus" | "coach";
  pgn: string;
  playerAccuracy: number;
  opponentAccuracy: number;
  estimatedElo: number;
  openingName: string;
  brilliants: number;
  blunders: number;
}

interface DesignState {
  boardTheme: BoardThemeId;
  uiTheme: UiThemeId;
  summaryMode: SummaryMode;
  soundEnabled: boolean;
  showLegalDots: boolean;
  reduceMotionPreview: boolean;
  displayName: string;
  /** Bot progression crowns: botId -> gold (Focus win) | silver (Coach win) */
  botCrowns: Record<string, "gold" | "silver">;
  puzzlesSolvedToday: number;
  gamesPlayedThisWeek: number;
  streakDays: number;
  savedGames: SavedGameRecord[];

  setBoardTheme: (theme: BoardThemeId) => void;
  setUiTheme: (theme: UiThemeId) => void;
  setSummaryMode: (mode: SummaryMode) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setShowLegalDots: (show: boolean) => void;
  setReduceMotionPreview: (reduced: boolean) => void;
  setDisplayName: (name: string) => void;
  recordBotCrown: (botId: string, crown: "gold" | "silver") => void;
  incrementPuzzlesSolved: () => void;
  saveCompletedGame: (record: SavedGameRecord) => void;
}

export const useDesignStore = create<DesignState>()(
  persist(
    (set) => ({
      boardTheme: "taketake",
      uiTheme: "dark",
      summaryMode: "hidden",
      soundEnabled: true,
      showLegalDots: true,
      reduceMotionPreview: false,
      displayName: "Yashwanth",
      botCrowns: {},
      puzzlesSolvedToday: 2,
      gamesPlayedThisWeek: 1,
      streakDays: 1,
      savedGames: [],

      setBoardTheme: (boardTheme) => {
        soundEngine.play("click");
        set({ boardTheme });
      },
      setUiTheme: (uiTheme) => {
        soundEngine.play("click");
        set({ uiTheme });
      },
      setSummaryMode: (summaryMode) => {
        soundEngine.play("click");
        set({ summaryMode });
      },
      setSoundEnabled: (soundEnabled) => {
        soundEngine.setMuted(!soundEnabled);
        if (soundEnabled) soundEngine.play("click");
        set({ soundEnabled });
      },
      setShowLegalDots: (showLegalDots) => {
        soundEngine.play("click");
        set({ showLegalDots });
      },
      setReduceMotionPreview: (reduceMotionPreview) => {
        soundEngine.play("click");
        set({ reduceMotionPreview });
      },
      setDisplayName: (displayName) => set({ displayName }),
      recordBotCrown: (botId, crown) =>
        set((state) => {
          const prev = state.botCrowns[botId];
          // Gold beats Silver; never downgrade Gold to Silver
          const next = prev === "gold" ? "gold" : crown;
          return { botCrowns: { ...state.botCrowns, [botId]: next } };
        }),
      incrementPuzzlesSolved: () =>
        set((state) => ({
          puzzlesSolvedToday: state.puzzlesSolvedToday + 1,
        })),
      saveCompletedGame: (record) =>
        set((state) => ({
          savedGames: [record, ...state.savedGames.filter((g) => g.id !== record.id)].slice(0, 40),
          gamesPlayedThisWeek: state.gamesPlayedThisWeek + 1,
        })),
    }),
    {
      name: "tempo-app-state-v2",
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundEngine.setMuted(!state.soundEnabled);
        }
      },
    }
  )
);
