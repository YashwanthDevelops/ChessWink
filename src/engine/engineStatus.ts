"use client";
import { useSyncExternalStore } from "react";

export type EngineLoadState = "idle" | "loading" | "ready" | "error";

export interface EngineStatusSnapshot {
  stockfish: EngineLoadState;
  stockfishThreads: number;
  stockfishLabel: string;
  maia: EngineLoadState;
  maiaProgress: number;
  maiaLabel: string;
  lastError: string | null;
}

let snapshot: EngineStatusSnapshot = {
  stockfish: "idle",
  stockfishThreads: 1,
  stockfishLabel: "Stockfish 19",
  maia: "idle",
  maiaProgress: 0,
  maiaLabel: "Maia 3",
  lastError: null,
};

const listeners = new Set<() => void>();

export function updateEngineStatus(partial: Partial<EngineStatusSnapshot>) {
  snapshot = { ...snapshot, ...partial };
  for (const fn of listeners) fn();
}

export function getEngineStatus(): EngineStatusSnapshot {
  return snapshot;
}

export function subscribeEngineStatus(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useEngineStatus(): EngineStatusSnapshot {
  return useSyncExternalStore(
    subscribeEngineStatus,
    getEngineStatus,
    getEngineStatus,
  );
}
