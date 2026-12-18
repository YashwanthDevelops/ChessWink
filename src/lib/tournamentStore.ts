import { randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import {
  adminForceCloseRoom,
  createRoom,
  getRoom,
  joinRoom,
  type MultiplayerRoom,
} from "@/lib/roomStore";
import { recordAdminEvent } from "@/lib/serverAdmin";

export type TournamentSize = 4 | 8 | 16;

export interface TournamentPlayer {
  id: string;
  token: string;
  name: string;
  joinedAt: number;
  seed: number;
}

export interface TournamentMatch {
  id: string;
  roundIndex: number; // 0-based (0 = first round)
  matchIndex: number; // 0-based within round
  whitePlayerId: string | null;
  blackPlayerId: string | null;
  whiteName: string | null;
  blackName: string | null;
  roomCode: string | null;
  status: "pending" | "waiting" | "playing" | "finished" | "bye" | "draw_tiebreak";
  winnerId: string | null;
  winnerName: string | null;
  scoreLabel: string | null; // "1 – 0", "0 – 1", "½ – ½", "BYE"
  ply: number;
  termination: string | null;
}

export interface TournamentRound {
  index: number;
  label: string; // e.g. "Quarter-Finals", "Semi-Finals", "Final"
  matches: TournamentMatch[];
}

export interface TournamentRecord {
  code: string;
  name: string;
  size: TournamentSize;
  whiteBaseSec: number;
  blackBaseSec: number;
  incSec: number;
  timeControlLabel: string;
  autoStart: boolean;
  status: "lobby" | "active" | "completed";
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
  championId: string | null;
  championName: string | null;
  players: TournamentPlayer[];
  rounds: TournamentRound[];
}

export interface PublicTournamentPlayer {
  id: string;
  name: string;
  seed: number;
  joinedAt: number;
}

export interface PublicTournamentSnapshot {
  code: string;
  name: string;
  size: TournamentSize;
  timeControlLabel: string;
  autoStart: boolean;
  status: TournamentRecord["status"];
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
  championId: string | null;
  championName: string | null;
  players: PublicTournamentPlayer[];
  rounds: TournamentRound[];
  serverNow: number;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function genCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
}

function genToken(): string {
  return randomBytes(16).toString("hex");
}

function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const dbHost = globalThis as typeof globalThis & {
  __chesswinkTournamentDb?: DatabaseSync;
};

function db(): DatabaseSync {
  if (dbHost.__chesswinkTournamentDb) return dbHost.__chesswinkTournamentDb;
  const dir =
    process.env.CHESSWINK_ROOM_DIR || join(process.cwd(), ".chesswink");
  mkdirSync(dir, { recursive: true });
  const SQLite = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const conn = new SQLite.DatabaseSync(join(dir, "rooms.sqlite"));
  conn.exec(
    "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS tournaments (code TEXT PRIMARY KEY, body TEXT NOT NULL, updated INTEGER NOT NULL);",
  );
  dbHost.__chesswinkTournamentDb = conn;
  return conn;
}

function loadRaw(rawCode: string): TournamentRecord | null {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  const row = db()
    .prepare("SELECT body FROM tournaments WHERE code=?")
    .get(code);
  if (!row?.body) return null;
  try {
    return JSON.parse(String(row.body)) as TournamentRecord;
  } catch {
    return null;
  }
}

function saveRaw(t: TournamentRecord): void {
  db()
    .prepare(
      "INSERT OR REPLACE INTO tournaments (code, body, updated) VALUES (?, ?, ?)",
    )
    .run(t.code, JSON.stringify(t), Date.now());
}

function roundLabel(matchCount: number): string {
  if (matchCount === 1) return "Final";
  if (matchCount === 2) return "Semi-Finals";
  if (matchCount === 4) return "Quarter-Finals";
  if (matchCount === 8) return "Round of 16";
  return `Round of ${matchCount * 2}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function spawnMatchRoom(
  t: TournamentRecord,
  whiteName: string,
  blackName: string,
): string {
  const created = createRoom({
    creatorName: whiteName,
    side: "white",
    whiteBaseSec: t.whiteBaseSec,
    blackBaseSec: t.blackBaseSec,
    incSec: t.incSec,
    timeControlLabel: t.timeControlLabel,
  });
  // Seat Black player immediately so both names appear on the board & clocks are ready
  // Wait: players join with their own browser token when they open /play/<code>!
  // If we pre-seat both tokens, a player clicking the link would become a spectator!
  // Instead, leave the room open for the first two players to click the link — OR
  // seat White with a deterministic token? Even better: we pass `creatorName` only?
  // Wait: in roomStore, createRoom seats 1 player (White) with a random seatToken!
  // If nobody has that seatToken in localStorage, BOTH players clicking `/play/<code>`
  // would fight for the Black seat!
  // SOLUTION: We attach the two players' tournament tokens directly as their seatTokens!
  void blackName;
  return created.room.code;
}

/**
 * Creates a ChessWink room for a tournament match and seats both players using
 * their tournament player tokens, so when either player opens `/play/<code>`
 * (or clicks "Play Match" from `/tournament/<code>`), they immediately sit in
 * their assigned White or Black seat with zero seat-token conflicts!
 */
function createSeededMatchRoom(
  t: TournamentRecord,
  white: TournamentPlayer,
  black: TournamentPlayer,
): string {
  const created = createRoom({
    creatorName: white.name,
    side: "white",
    whiteBaseSec: t.whiteBaseSec,
    blackBaseSec: t.blackBaseSec,
    incSec: t.incSec,
    timeControlLabel: t.timeControlLabel,
    seatToken: white.token,
  });
  joinRoom(created.room.code, black.name, black.token);
  return created.room.code;
}

function buildEmptyBracket(size: TournamentSize): TournamentRound[] {
  const totalRounds = Math.log2(size);
  const rounds: TournamentRound[] = [];
  for (let r = 0; r < totalRounds; r++) {
    const matchCount = size / Math.pow(2, r + 1);
    const matches: TournamentMatch[] = [];
    for (let m = 0; m < matchCount; m++) {
      matches.push({
        id: `R${r + 1}-M${m + 1}`,
        roundIndex: r,
        matchIndex: m,
        whitePlayerId: null,
        blackPlayerId: null,
        whiteName: null,
        blackName: null,
        roomCode: null,
        status: "pending",
        winnerId: null,
        winnerName: null,
        scoreLabel: null,
        ply: 0,
        termination: null,
      });
    }
    rounds.push({
      index: r,
      label: roundLabel(matchCount),
      matches,
    });
  }
  return rounds;
}

function playerById(
  t: TournamentRecord,
  id: string | null,
): TournamentPlayer | null {
  if (!id) return null;
  return t.players.find((p) => p.id === id) ?? null;
}

function advanceWinnersAndSpawnNextRooms(t: TournamentRecord): boolean {
  let changed = false;

  for (let r = 0; r < t.rounds.length - 1; r++) {
    const curRound = t.rounds[r];
    const nextRound = t.rounds[r + 1];

    for (let m = 0; m < nextRound.matches.length; m++) {
      const target = nextRound.matches[m];
      const feederA = curRound.matches[m * 2];
      const feederB = curRound.matches[m * 2 + 1];

      // Populate White slot from feederA winner
      if (feederA?.winnerId && target.whitePlayerId !== feederA.winnerId) {
        target.whitePlayerId = feederA.winnerId;
        target.whiteName = feederA.winnerName;
        changed = true;
      }
      // Populate Black slot from feederB winner
      if (feederB?.winnerId && target.blackPlayerId !== feederB.winnerId) {
        target.blackPlayerId = feederB.winnerId;
        target.blackName = feederB.winnerName;
        changed = true;
      }

      // If both players are now known and match hasn't spawned a room yet -> auto-create room!
      if (
        target.status === "pending" &&
        target.whitePlayerId &&
        target.blackPlayerId &&
        !target.roomCode
      ) {
        const white = playerById(t, target.whitePlayerId);
        const black = playerById(t, target.blackPlayerId);
        if (white && black) {
          target.roomCode = createSeededMatchRoom(t, white, black);
          target.status = "playing";
          changed = true;
          recordAdminEvent(
            "room",
            `Tournament ${t.code} ${nextRound.label} spawned ${target.roomCode}`,
            `${white.name} vs ${black.name}`,
          );
        }
      }
    }
  }

  // Check if Final has a winner
  const finalMatch = t.rounds.at(-1)?.matches[0];
  if (finalMatch?.winnerId && t.status !== "completed") {
    t.status = "completed";
    t.completedAt = Date.now();
    t.championId = finalMatch.winnerId;
    t.championName = finalMatch.winnerName;
    changed = true;
    recordAdminEvent(
      "system",
      `Tournament ${t.code} completed`,
      `Champion: ${finalMatch.winnerName ?? "Unknown"}`,
    );
  }

  return changed;
}

function syncTournamentMatches(t: TournamentRecord): boolean {
  if (t.status === "lobby") return false;
  let changed = false;

  for (const round of t.rounds) {
    for (const match of round.matches) {
      if (!match.roomCode || match.status === "finished" || match.status === "bye") {
        continue;
      }
      const room: MultiplayerRoom | null = getRoom(match.roomCode);
      if (!room) continue;

      if (match.ply !== room.ply) {
        match.ply = room.ply;
        changed = true;
      }

      if (room.status === "finished") {
        match.termination = room.termination;
        if (room.winner === "w") {
          match.status = "finished";
          match.winnerId = match.whitePlayerId;
          match.winnerName = match.whiteName;
          match.scoreLabel = "1 – 0";
          changed = true;
        } else if (room.winner === "b") {
          match.status = "finished";
          match.winnerId = match.blackPlayerId;
          match.winnerName = match.blackName;
          match.scoreLabel = "0 – 1";
          changed = true;
        } else if (room.winner === "draw") {
          if (match.status !== "draw_tiebreak") {
            match.status = "draw_tiebreak";
            match.scoreLabel = "½ – ½";
            changed = true;
          }
        }
      } else {
        const nextStatus = room.status === "playing" ? "playing" : "waiting";
        if (match.status !== nextStatus) {
          match.status = nextStatus;
          changed = true;
        }
      }
    }
  }

  if (advanceWinnersAndSpawnNextRooms(t)) {
    changed = true;
  }

  return changed;
}

function startBracket(t: TournamentRecord): TournamentRecord {
  if (t.status !== "lobby") return t;
  if (t.players.length < 2) {
    throw new Error("Need at least 2 players to start the tournament");
  }

  // Pick smallest power of 2 >= players.length (4, 8, or 16) capped to t.size
  let bracketSize: TournamentSize = 4;
  if (t.players.length > 8) bracketSize = 16;
  else if (t.players.length > 4) bracketSize = 8;
  else bracketSize = 4;
  if (t.players.length === t.size) bracketSize = t.size;

  const shuffled = shuffle(t.players).map((p, idx) => ({
    ...p,
    seed: idx + 1,
  }));
  t.players = shuffled;
  t.size = bracketSize;
  t.rounds = buildEmptyBracket(bracketSize);
  t.status = "active";
  t.startedAt = Date.now();

  const round0 = t.rounds[0];
  const matchCount = round0.matches.length;

  // Distribute players evenly across Round 1 slots (gives BYEs cleanly if < bracketSize)
  for (let i = 0; i < matchCount; i++) {
    const match = round0.matches[i];
    const p1 = shuffled[i] ?? null;
    const p2 = shuffled[i + matchCount] ?? null;

    if (p1 && p2) {
      match.whitePlayerId = p1.id;
      match.whiteName = p1.name;
      match.blackPlayerId = p2.id;
      match.blackName = p2.name;
      match.roomCode = createSeededMatchRoom(t, p1, p2);
      match.status = "playing";
    } else if (p1) {
      match.whitePlayerId = p1.id;
      match.whiteName = p1.name;
      match.status = "bye";
      match.winnerId = p1.id;
      match.winnerName = p1.name;
      match.scoreLabel = "BYE";
    }
  }

  advanceWinnersAndSpawnNextRooms(t);
  saveRaw(t);
  recordAdminEvent(
    "system",
    `Tournament ${t.code} started (${t.name})`,
    `${t.players.length} players · ${t.timeControlLabel}`,
  );
  return t;
}

export function toPublicTournament(t: TournamentRecord): PublicTournamentSnapshot {
  return {
    code: t.code,
    name: t.name,
    size: t.size,
    timeControlLabel: t.timeControlLabel,
    autoStart: t.autoStart,
    status: t.status,
    createdAt: t.createdAt,
    startedAt: t.startedAt,
    completedAt: t.completedAt,
    championId: t.championId,
    championName: t.championName,
    players: t.players.map((p) => ({
      id: p.id,
      name: p.name,
      seed: p.seed,
      joinedAt: p.joinedAt,
    })),
    rounds: t.rounds,
    serverNow: Date.now(),
  };
}

export function createTournament(params: {
  name: string;
  size: TournamentSize;
  whiteBaseSec: number;
  blackBaseSec?: number;
  incSec: number;
  timeControlLabel: string;
  autoStart?: boolean;
}): PublicTournamentSnapshot {
  const safeSize: TournamentSize =
    params.size === 16 ? 16 : params.size === 8 ? 8 : 4;
  let code = genCode();
  while (loadRaw(code)) code = genCode();

  const whiteBaseSec = Math.max(30, Math.min(3600, Math.round(params.whiteBaseSec || 180)));
  const blackBaseSec = Math.max(
    30,
    Math.min(3600, Math.round(params.blackBaseSec ?? whiteBaseSec)),
  );
  const incSec = Math.max(0, Math.min(60, Math.round(params.incSec || 0)));

  const record: TournamentRecord = {
    code,
    name: params.name.trim().slice(0, 40) || "ChessWink Knockout",
    size: safeSize,
    whiteBaseSec,
    blackBaseSec,
    incSec,
    timeControlLabel: params.timeControlLabel.trim().slice(0, 24) || "3 + 2",
    autoStart: params.autoStart !== false,
    status: "lobby",
    createdAt: Date.now(),
    startedAt: null,
    completedAt: null,
    championId: null,
    championName: null,
    players: [],
    rounds: buildEmptyBracket(safeSize),
  };

  saveRaw(record);
  recordAdminEvent(
    "admin",
    `Created tournament ${code}`,
    `${record.name} · ${safeSize}P · ${record.timeControlLabel}`,
  );
  return toPublicTournament(record);
}

export function getTournament(rawCode: string): PublicTournamentSnapshot | null {
  const t = loadRaw(rawCode);
  if (!t) return null;
  if (syncTournamentMatches(t)) {
    saveRaw(t);
  }
  return toPublicTournament(t);
}

export function listTournaments(): PublicTournamentSnapshot[] {
  const rows = db()
    .prepare("SELECT body FROM tournaments ORDER BY updated DESC LIMIT 50")
    .all();
  const out: PublicTournamentSnapshot[] = [];
  for (const row of rows) {
    try {
      const t = JSON.parse(String(row.body)) as TournamentRecord;
      if (syncTournamentMatches(t)) saveRaw(t);
      out.push(toPublicTournament(t));
    } catch {
      // skip malformed row
    }
  }
  return out;
}

export function joinTournament(params: {
  code: string;
  name: string;
  playerToken?: string;
}):
  | {
      ok: true;
      playerId: string;
      playerToken: string;
      tournament: PublicTournamentSnapshot;
    }
  | { ok: false; status: number; error: string } {
  const t = loadRaw(params.code);
  if (!t) return { ok: false, status: 404, error: "Tournament not found" };

  if (syncTournamentMatches(t)) saveRaw(t);

  const incomingToken = params.playerToken?.trim() || "";
  if (incomingToken) {
    const existing = t.players.find((p) => p.token === incomingToken);
    if (existing) {
      return {
        ok: true,
        playerId: existing.id,
        playerToken: existing.token,
        tournament: toPublicTournament(t),
      };
    }
  }

  if (t.status !== "lobby") {
    return {
      ok: false,
      status: 409,
      error: "This tournament has already started. You can still spectate live!",
    };
  }

  if (t.players.length >= t.size) {
    return { ok: false, status: 409, error: "Tournament lobby is full." };
  }

  const cleanName = params.name.trim().slice(0, 20);
  if (!cleanName) {
    return { ok: false, status: 400, error: "Please enter your name." };
  }

  const playerToken = incomingToken || genToken();
  const player: TournamentPlayer = {
    id: `p-${t.players.length + 1}-${randomBytes(3).toString("hex")}`,
    token: playerToken,
    name: cleanName,
    joinedAt: Date.now(),
    seed: t.players.length + 1,
  };
  t.players.push(player);
  saveRaw(t);

  // Auto-allocate & start the moment the lobby is full!
  if (t.autoStart && t.players.length >= t.size) {
    startBracket(t);
  }

  return {
    ok: true,
    playerId: player.id,
    playerToken: player.token,
    tournament: toPublicTournament(t),
  };
}

export function adminStartTournament(
  rawCode: string,
): { ok: true; tournament: PublicTournamentSnapshot } | { ok: false; error: string } {
  const t = loadRaw(rawCode);
  if (!t) return { ok: false, error: "Tournament not found" };
  if (t.status !== "lobby") return { ok: false, error: "Tournament already started" };
  if (t.players.length < 2) {
    return { ok: false, error: "Need at least 2 players in lobby to start" };
  }
  startBracket(t);
  return { ok: true, tournament: toPublicTournament(t) };
}

export function adminTiebreakMatch(
  rawCode: string,
  matchId: string,
): { ok: true; tournament: PublicTournamentSnapshot } | { ok: false; error: string } {
  const t = loadRaw(rawCode);
  if (!t) return { ok: false, error: "Tournament not found" };
  for (const round of t.rounds) {
    const match = round.matches.find((m) => m.id === matchId);
    if (!match) continue;
    const white = playerById(t, match.whitePlayerId);
    const black = playerById(t, match.blackPlayerId);
    if (!white || !black) {
      return { ok: false, error: "Match players not assigned" };
    }
    // Swap colors for tiebreak rematch!
    match.whitePlayerId = black.id;
    match.whiteName = black.name;
    match.blackPlayerId = white.id;
    match.blackName = white.name;
    match.roomCode = createSeededMatchRoom(t, black, white);
    match.status = "playing";
    match.winnerId = null;
    match.winnerName = null;
    match.scoreLabel = null;
    match.ply = 0;
    match.termination = null;
    saveRaw(t);
    recordAdminEvent(
      "admin",
      `Started tiebreak ${match.roomCode} in ${t.code} (${matchId})`,
      `${black.name} vs ${white.name}`,
    );
    return { ok: true, tournament: toPublicTournament(t) };
  }
  return { ok: false, error: "Match not found" };
}

export function adminAwardTournamentMatch(
  rawCode: string,
  matchId: string,
  side: "w" | "b",
): { ok: true; tournament: PublicTournamentSnapshot } | { ok: false; error: string } {
  const t = loadRaw(rawCode);
  if (!t) return { ok: false, error: "Tournament not found" };
  for (const round of t.rounds) {
    const match = round.matches.find((m) => m.id === matchId);
    if (!match) continue;
    const winnerId = side === "w" ? match.whitePlayerId : match.blackPlayerId;
    const winnerName = side === "w" ? match.whiteName : match.blackName;
    if (!winnerId) return { ok: false, error: "Selected side has no player" };

    if (match.roomCode) adminForceCloseRoom(match.roomCode);
    match.status = "finished";
    match.winnerId = winnerId;
    match.winnerName = winnerName;
    match.scoreLabel = side === "w" ? "1 – 0" : "0 – 1";
    match.termination = "Awarded by admin";
    advanceWinnersAndSpawnNextRooms(t);
    saveRaw(t);
    recordAdminEvent(
      "admin",
      `Awarded ${matchId} in ${t.code} to ${winnerName ?? side}`,
    );
    return { ok: true, tournament: toPublicTournament(t) };
  }
  return { ok: false, error: "Match not found" };
}

export function adminDeleteTournament(rawCode: string): boolean {
  const code = normalizeCode(rawCode);
  const res = db()
    .prepare("DELETE FROM tournaments WHERE code=?")
    .run(code);
  const ok = Number(res.changes ?? 0) > 0;
  if (ok) recordAdminEvent("admin", `Deleted tournament ${code}`);
  return ok;
}

// Keep unused helper reference out of bundle warnings
void spawnMatchRoom;
