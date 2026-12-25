"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BoardThemeId } from "@/lib/tokens";
import { isRecord } from "@/lib/api";
import { localDay, stats, type Clock, type Mode } from "@/lib/game";
import { soundEngine } from "@/lib/sound";

export type Side = "w" | "b";
export interface ActiveGame {
  id: string;
  botId: string;
  player: Side;
  mode: Mode;
  coached: boolean;
  tc: string;
  pgn: string;
  fen: string;
  clocks: Clock[];
}
export interface SavedGameRecord {
  id: string;
  createdAt: number;
  mode: "bot" | "friend" | "import";
  opponentName: string;
  botId?: string;
  playerColor: Side;
  result: "win" | "loss" | "draw" | "unfinished";
  termination: string;
  timeControlLabel: string;
  lesson?: string;
  retryPly?: number;
  summaryModeUsed: Mode;
  pgn: string;
  fen?: string;
  roomCode?: string;
}
interface Preferences {
  boardTheme: BoardThemeId;
  pieceSet: "Modern" | "Classic" | "Bold" | "Minimal";
  speed: "Standard" | "Fast" | "Reduced";
  soundEnabled: boolean;
  moveSounds: boolean;
  captureSounds: boolean;
  hapticsEnabled: boolean;
  showLegalDots: boolean;
  showThreats: boolean;
  coordinates: boolean;
  highlights: boolean;
  zen: boolean;
  botSpeech: boolean;
  celebrations: boolean;
  emotesMuted: boolean;
}
export const defaults: Preferences = {
  boardTheme: "sage",
  pieceSet: "Modern",
  speed: "Standard",
  soundEnabled: true,
  moveSounds: true,
  captureSounds: true,
  hapticsEnabled: true,
  showLegalDots: true,
  showThreats: false,
  coordinates: true,
  highlights: true,
  zen: false,
  botSpeech: false,
  celebrations: true,
  emotesMuted: false,
};
type Activity = Record<number, { games: number; puzzles: string[] }>;
interface State extends Preferences {
  displayName: string;
  active: ActiveGame | null;
  savedGames: SavedGameRecord[];
  activity: Activity;
  puzzlesSolvedToday: number;
  gamesPlayedThisWeek: number;
  streakDays: number;
  day: number;
  puzzleRating: number;
  ratedPuzzleIds: string[];
  seenPuzzleIds: string[];
  puzzleRushBest: number;
  completedEndgames: string[];
  hasSeenTour: boolean;
  botCrowns: Record<string, "gold" | "silver">;
  configure: (p: Partial<Preferences>) => void;
  setDisplayName: (s: string) => void;
  setActive: (game: ActiveGame | null) => void;
  refresh: () => void;
  solve: (id: string) => void;
  markPuzzleSeen: (id: string) => void;
  recordPuzzleResult: (
    puzzleId: string,
    puzzleRating: number,
    solved: boolean,
    hinted?: boolean,
  ) => number;
  recordRushScore: (score: number) => void;
  completeEndgame: (id: string) => void;
  setHasSeenTour: (seen: boolean) => void;
  setLesson: (id: string, lesson: string, retryPly?: number) => void;
  saveCompletedGame: (g: SavedGameRecord) => void;
}
function activityForDay(activity: Activity, puzzle?: string) {
  const day = localDay();
  const old = activity[day] ?? { games: 0, puzzles: [] };
  const next = {
    ...activity,
    [day]: puzzle
      ? { ...old, puzzles: [...new Set([...old.puzzles, puzzle])] }
      : { ...old, games: old.games + 1 },
  };
  return { activity: next, day, ...stats(next, day) };
}
export const useDesignStore = create<State>()(
  persist(
    (set) => ({
      ...defaults,
      displayName: "Guest",
      active: null,
      savedGames: [],
      activity: {},
      day: localDay(),
      ...stats({}),
      puzzleRating: 900,
      ratedPuzzleIds: [],
      seenPuzzleIds: [],
      puzzleRushBest: 0,
      completedEndgames: [],
      hasSeenTour: false,
      botCrowns: {},
      configure: (p) =>
        set((s) => {
          soundEngine.configure({ ...s, ...p });
          return p;
        }),
      setDisplayName: (name) =>
        set({ displayName: name.trim().slice(0, 20) || "Guest" }),
      setActive: (active) => set({ active }),
      refresh: () => set((s) => ({ day: localDay(), ...stats(s.activity) })),
      solve: (id) =>
        set((s) => ({
          ...activityForDay(s.activity, id),
          seenPuzzleIds: [
            ...(s.seenPuzzleIds ?? []).filter((seenId) => seenId !== id),
            id,
          ].slice(-1500),
        })),
      markPuzzleSeen: (id) =>
        set((s) => {
          const prev = s.seenPuzzleIds ?? [];
          if (prev[prev.length - 1] === id) return s;
          return {
            seenPuzzleIds: [...prev.filter((seenId) => seenId !== id), id].slice(
              -1500,
            ),
          };
        }),
      recordPuzzleResult: (puzzleId, targetRating, solved, hinted = false) => {
        let delta = 0;
        set((s) => {
          if (s.ratedPuzzleIds.includes(puzzleId)) return s;
          const ratedPuzzleIds = [...s.ratedPuzzleIds, puzzleId];
          const seenPuzzleIds = [
            ...(s.seenPuzzleIds ?? []).filter((seenId) => seenId !== puzzleId),
            puzzleId,
          ].slice(-1500);
          if (hinted) return { ratedPuzzleIds, seenPuzzleIds };
          const current = s.puzzleRating || 900;
          const expected =
            1 / (1 + Math.pow(10, (targetRating - current) / 400));
          const k = 32;
          delta = Math.round(k * ((solved ? 1 : 0) - expected));
          if (solved && delta < 5) delta = 5;
          if (!solved && delta > -5) delta = -5;
          const next = Math.max(400, Math.min(2400, current + delta));
          return { puzzleRating: next, ratedPuzzleIds, seenPuzzleIds };
        });
        return delta;
      },
      recordRushScore: (score) =>
        set((s) => ({
          puzzleRushBest: Math.max(s.puzzleRushBest || 0, score),
        })),
      completeEndgame: (id) =>
        set((s) => ({
          completedEndgames: [...new Set([...(s.completedEndgames ?? []), id])],
        })),
      setHasSeenTour: (seen) => set({ hasSeenTour: seen }),
      setLesson: (id, lesson, retryPly) =>
        set((s) => ({
          savedGames: s.savedGames.map((g) =>
            g.id === id ? { ...g, lesson, retryPly } : g,
          ),
        })),
      saveCompletedGame: (g) =>
        set((s) => {
          if (s.savedGames.some((saved) => saved.id === g.id)) return s;
          const savedGames = [g, ...s.savedGames].slice(0, 40);
          if (g.mode === "import") return { savedGames };
          const botCrowns = { ...s.botCrowns };
          if (g.botId && g.result === "win" && botCrowns[g.botId] !== "gold")
            botCrowns[g.botId] =
              g.summaryModeUsed === "focus" ? "gold" : "silver";
          return {
            ...activityForDay(s.activity),
            savedGames,
            botCrowns,
            active: s.active?.id === g.id ? null : s.active,
          };
        }),
    }),
    {
      name: "tempo-app-state-v2",
      version: 4,
      skipHydration: true,
      migrate: (raw, version) => {
        const old = isRecord(raw) ? raw : {};
        const ratedPuzzleIds = Array.isArray(old.ratedPuzzleIds)
          ? old.ratedPuzzleIds.filter((x): x is string => typeof x === "string")
          : [];
        const seenPuzzleIds = Array.isArray(old.seenPuzzleIds)
          ? old.seenPuzzleIds.filter((x): x is string => typeof x === "string")
          : [];
        if (version >= 3) {
          return {
            ...defaults,
            ...old,
            ratedPuzzleIds,
            seenPuzzleIds,
          };
        }
        const games = Array.isArray(old.savedGames)
          ? old.savedGames.filter(
              (g): g is SavedGameRecord =>
                isRecord(g) &&
                typeof g.id === "string" &&
                typeof g.createdAt === "number",
            )
          : [];
        const activity: Activity = {};
        for (const g of games) {
          if (g.mode === "import" || g.id.startsWith("pgn-")) continue;
          const day = localDay(new Date(g.createdAt));
          (activity[day] ??= { games: 0, puzzles: [] }).games++;
        }
        const boardTheme: BoardThemeId =
          old.boardTheme === "taketake" ||
          old.boardTheme === "sage" ||
          old.boardTheme === "slate" ||
          old.boardTheme === "walnut"
            ? old.boardTheme
            : "sage";
        return {
          ...defaults,
          boardTheme,
          soundEnabled:
            typeof old.soundEnabled === "boolean" ? old.soundEnabled : true,
          showLegalDots:
            typeof old.showLegalDots === "boolean" ? old.showLegalDots : true,
          savedGames: games,
          ratedPuzzleIds,
          seenPuzzleIds,
          botCrowns: isRecord(old.botCrowns) ? old.botCrowns : {},
          activity,
          displayName:
            old.displayName === "Yashwanth" ||
            typeof old.displayName !== "string" ||
            !old.displayName
              ? "Guest"
              : old.displayName,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundEngine.configure(state);
          state.refresh();
        }
      },
    },
  ),
);
