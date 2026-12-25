import { SQUARES, type Square } from "chess.js";
import { TIME_PRESETS, type TimeControlPreset } from "./tokens";

export type PromotionPiece = "q" | "r" | "b" | "n";

const SQUARE_SET: ReadonlySet<string> = new Set(SQUARES);

export function isSquare(value: unknown): value is Square {
  return typeof value === "string" && SQUARE_SET.has(value);
}

export function toPromotion(value: unknown): PromotionPiece | undefined {
  return value === "q" || value === "r" || value === "b" || value === "n"
    ? value
    : undefined;
}

const UNTIMED_PRESET: TimeControlPreset =
  TIME_PRESETS.find((t) => t.id === "untimed") ?? TIME_PRESETS[0];

export function preset(tc: string | null): TimeControlPreset {
  return (
    TIME_PRESETS.find((t) => t.id === tc?.replaceAll(" ", "+")) ?? UNTIMED_PRESET
  );
}

export type Mode = "focus" | "coach";

export function playUrl(
  bot: string,
  tc: string,
  mode: Mode = "focus",
  side = "w",
) {
  return "/play?" + new URLSearchParams({ bot, tc, mode, side });
}

export function localDay(date = new Date()) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}

export function stats(
  activity: Record<number, { puzzles: string[]; games: number }>,
  day = localDay(),
) {
  const monday = day - ((day + 3) % 7);
  let games = 0,
    streak = 0;
  for (let d = monday; d <= day; d++) games += activity[d]?.games ?? 0;
  for (let d = activity[day] ? day : day - 1; activity[d]; d--) streak++;
  return {
    puzzlesSolvedToday: activity[day]?.puzzles.length ?? 0,
    gamesPlayedThisWeek: games,
    streakDays: streak,
  };
}

export type Clock = { w: number; b: number; since: number | null };

export function remaining(clock: Clock, turn: "w" | "b", now = Date.now()) {
  return {
    ...clock,
    [turn]: Math.max(
      0,
      clock[turn] - (clock.since === null ? 0 : Math.max(0, now - clock.since)),
    ),
  };
}

export function afterMove(
  clock: Clock,
  turn: "w" | "b",
  ply: number,
  inc: number,
  now = Date.now(),
): Clock {
  const time = remaining(clock, turn, now);
  if (clock.since !== null) time[turn] += inc * 1000;
  time.since = ply >= 2 && time.w > 0 && time.b > 0 ? now : null;
  return time;
}
