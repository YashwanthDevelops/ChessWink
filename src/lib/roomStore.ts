import { randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { Chess, type Square } from "chess.js";

export interface RoomPlayer {
  token: string;
  name: string;
  connected: boolean;
}

export interface RoomEmote {
  from: "w" | "b";
  text: string;
  at: number;
}

export interface ChatMessage {
  id: string;
  clientId: string;
  from: "w" | "b";
  text: string;
  at: number;
}

export interface MultiplayerRoom {
  code: string;
  matchId: string;
  createdAt: number;
  status: "waiting" | "playing" | "finished";
  whiteBaseMs: number;
  blackBaseMs: number;
  incrementMs: number;
  timeControlLabel: string;
  whiteMs: number;
  blackMs: number;
  /** Timestamp (ms) when active clock started ticking; null before ply >= 2 or when untimed */
  turnStartedAt: number | null;
  fen: string;
  pgn: string;
  ply: number;
  lastMove: { from: Square; to: Square; san: string } | null;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  drawOfferFrom: "w" | "b" | null;
  winner: "w" | "b" | "draw" | null;
  termination: string | null;
  rematchVotes: ("w" | "b")[];
  lastEmote?: RoomEmote | null;
  chatRevision?: number;
  chatMessages?: ChatMessage[];
  chatClientIds?: string[];
}

export interface PublicRoomSnapshot {
  code: string;
  matchId: string;
  status: MultiplayerRoom["status"];
  whiteBaseMs: number;
  blackBaseMs: number;
  incrementMs: number;
  timeControlLabel: string;
  whiteMs: number;
  blackMs: number;
  turnStartedAt: number | null;
  serverNow: number;
  fen: string;
  pgn: string;
  ply: number;
  lastMove: MultiplayerRoom["lastMove"];
  whiteName: string | null;
  blackName: string | null;
  whiteConnected: boolean;
  blackConnected: boolean;
  drawOfferFrom: "w" | "b" | null;
  winner: "w" | "b" | "draw" | null;
  termination: string | null;
  rematchVotes: ("w" | "b")[];
  lastEmote: RoomEmote | null;
  chatRevision: number;
}

type Listener = (snapshot: PublicRoomSnapshot) => void;

const state = globalThis as typeof globalThis & { chesswinkDb?: DatabaseSync };
const expiry = 7 * 24 * 60 * 60 * 1000;
function database() {
  if (state.chesswinkDb) return state.chesswinkDb;
  const dir =
    process.env.CHESSWINK_ROOM_DIR || join(process.cwd(), ".chesswink");
  mkdirSync(dir, { recursive: true });
  const SQLite = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const db = new SQLite.DatabaseSync(join(dir, "rooms.sqlite"));
  db.exec(
    "PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, body TEXT, updated INTEGER, version INTEGER)",
  );
  state.chesswinkDb = db;
  db.prepare("DELETE FROM rooms WHERE updated < ?").run(Date.now() - expiry);
  // Re-arm clocks after a restart, even before both clients reconnect.
  for (const row of db
    .prepare(
      "SELECT body FROM rooms WHERE json_extract(body,'$.status')='playing'",
    )
    .all())
    schedule(JSON.parse(String(row.body)));
  return db;
}
function atomic<T>(operation: () => T) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Map<string, Set<Listener>>();
function schedule(room: MultiplayerRoom) {
  clearTimeout(timers.get(room.code));
  timers.delete(room.code);
  if (room.status !== "playing" || room.turnStartedAt === null) return;
  const ms = room.fen.split(" ")[1] === "w" ? room.whiteMs : room.blackMs;
  const timer = setTimeout(
    () =>
      atomic(() => {
        timers.delete(room.code);
        const current = load(room.code);
        if (!current) return;
        if (current.status !== "playing") return;
        syncClocks(current, Date.now());
        if (String(current.status) === "finished") broadcast(current);
        else schedule(current);
      }),
    Math.max(1, room.turnStartedAt + ms - Date.now() + 1),
  );
  timer.unref();
  timers.set(room.code, timer);
}
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function genCode() {
  return Array.from(
    { length: 6 },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join("");
}
function genToken() {
  return randomBytes(24).toString("hex");
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

function syncClocks(room: MultiplayerRoom, now: number) {
  if (room.status !== "playing" || room.turnStartedAt === null) return;
  if (room.whiteBaseMs === 0 && room.blackBaseMs === 0) return;

  const chess = new Chess(room.fen);
  const turn = chess.turn();
  const elapsed = Math.max(0, now - room.turnStartedAt);

  if (turn === "w") {
    room.whiteMs = Math.max(0, room.whiteMs - elapsed);
    if (room.whiteMs <= 0) {
      room.status = "finished";
      room.winner = "b";
      room.termination = "White ran out of time";
      room.turnStartedAt = null;
      return;
    }
  } else {
    room.blackMs = Math.max(0, room.blackMs - elapsed);
    if (room.blackMs <= 0) {
      room.status = "finished";
      room.winner = "w";
      room.termination = "Black ran out of time";
      room.turnStartedAt = null;
      return;
    }
  }
  room.turnStartedAt = now;
}

export function toPublicSnapshot(room: MultiplayerRoom): PublicRoomSnapshot {
  const now = Date.now();
  syncClocks(room, now);
  return {
    code: room.code,
    matchId: room.matchId,
    status: room.status,
    whiteBaseMs: room.whiteBaseMs,
    blackBaseMs: room.blackBaseMs,
    incrementMs: room.incrementMs,
    timeControlLabel: room.timeControlLabel,
    whiteMs: room.whiteMs,
    blackMs: room.blackMs,
    turnStartedAt: room.turnStartedAt,
    serverNow: now,
    fen: room.fen,
    pgn: room.pgn,
    ply: room.ply,
    lastMove: room.lastMove,
    whiteName: room.white?.name ?? null,
    blackName: room.black?.name ?? null,
    whiteConnected: Boolean(room.white?.connected),
    blackConnected: Boolean(room.black?.connected),
    drawOfferFrom: room.drawOfferFrom,
    winner: room.winner,
    termination: room.termination,
    rematchVotes: room.rematchVotes,
    lastEmote: room.lastEmote ?? null,
    chatRevision: room.chatRevision ?? 0,
  };
}

function persist(room: MultiplayerRoom) {
  database()
    .prepare(
      "INSERT INTO rooms VALUES(?,?,?,1) ON CONFLICT(code) DO UPDATE SET body=excluded.body,updated=excluded.updated,version=rooms.version+1",
    )
    .run(room.code, JSON.stringify(room), Date.now());
}

function notifyRoom(snapshot: PublicRoomSnapshot) {
  for (const fn of listeners.get(snapshot.code) ?? []) fn(snapshot);
}

function broadcast(room: MultiplayerRoom) {
  const snap = toPublicSnapshot(room);
  persist(room);
  schedule(room);
  notifyRoom(snap);
}
export function subscribeRoom(raw: string, fn: Listener) {
  const code = normalizeCode(raw);
  const set = listeners.get(code) ?? new Set<Listener>();
  listeners.set(code, set);
  let previous = "";
  const send = (snap: PublicRoomSnapshot) => {
    const key = JSON.stringify([
      snap.matchId,
      snap.ply,
      snap.status,
      snap.drawOfferFrom,
      snap.rematchVotes,
      snap.lastEmote?.at ?? 0,
      snap.chatRevision,
      snap.whiteConnected,
      snap.blackConnected,
      snap.turnStartedAt === null
        ? [snap.whiteMs, snap.blackMs]
        : snap.turnStartedAt +
          (snap.fen.split(" ")[1] === "w" ? snap.whiteMs : snap.blackMs),
    ]);
    if (key !== previous) {
      previous = key;
      fn(snap);
    }
  };
  set.add(send);
  // Also observe writes from other processes serving this same SQLite file.
  const version = () =>
    database().prepare("SELECT version FROM rooms WHERE code=?").get(code)
      ?.version;
  let last = version();
  const poll = setInterval(() => {
    const next = version();
    if (next !== last) {
      last = next;
      const r = getRoom(code);
      if (r) send(toPublicSnapshot(r));
    }
  }, 300);
  poll.unref();
  return () => {
    clearInterval(poll);
    set.delete(send);
    if (!set.size) listeners.delete(code);
  };
}
function load(raw: string): MultiplayerRoom | null {
  const row = database()
    .prepare("SELECT body FROM rooms WHERE code=? AND updated>=?")
    .get(normalizeCode(raw), Date.now() - expiry);
  return row ? JSON.parse(String(row.body)) : null;
}
export function getRoom(raw: string) {
  return atomic(() => {
    const r = load(raw);
    if (r && r.status === "playing") {
      syncClocks(r, Date.now());
      if (String(r.status) === "finished") broadcast(r);
    }
    return r;
  });
}
function create(params: {
  creatorName: string;
  side: "white" | "black" | "random";
  whiteBaseSec: number;
  blackBaseSec: number;
  incSec: number;
  timeControlLabel: string;
}): { room: PublicRoomSnapshot; seatToken: string; color: "w" | "b" } {
  let code = genCode();
  while (load(code)) code = genCode();

  const color: "w" | "b" =
    params.side === "white"
      ? "w"
      : params.side === "black"
        ? "b"
        : Math.random() < 0.5
          ? "w"
          : "b";

  const token = genToken();
  const player: RoomPlayer = {
    token,
    name: params.creatorName.trim().slice(0, 20) || "Player 1",
    connected: true,
  };

  const chess = new Chess();
  const room: MultiplayerRoom = {
    code,
    matchId: genToken(),
    createdAt: Date.now(),
    status: "waiting",
    whiteBaseMs: Math.max(0, params.whiteBaseSec * 1000),
    blackBaseMs: Math.max(0, params.blackBaseSec * 1000),
    incrementMs: Math.max(0, params.incSec * 1000),
    timeControlLabel: params.timeControlLabel || "3 + 2",
    whiteMs: Math.max(0, params.whiteBaseSec * 1000),
    blackMs: Math.max(0, params.blackBaseSec * 1000),
    turnStartedAt: null,
    fen: chess.fen(),
    pgn: "",
    ply: 0,
    lastMove: null,
    white: color === "w" ? player : null,
    black: color === "b" ? player : null,
    drawOfferFrom: null,
    winner: null,
    termination: null,
    rematchVotes: [],
    lastEmote: null,
  };

  database()
    .prepare("DELETE FROM rooms WHERE updated<?")
    .run(Date.now() - expiry);
  database()
    .prepare(
      "DELETE FROM rooms WHERE code NOT IN (SELECT code FROM rooms ORDER BY updated DESC LIMIT 2000)",
    )
    .run();
  broadcast(room);
  return { room: toPublicSnapshot(room), seatToken: token, color };
}

function enter(
  rawCode: string,
  joinerName: string,
  existingToken?: string | null,
): {
  room: PublicRoomSnapshot;
  seatToken: string | null;
  role: "w" | "b" | "spectator";
} | null {
  const room = load(rawCode);
  if (!room) return null;

  // Seamless reconnect via anonymous seatToken
  if (existingToken) {
    if (room.white?.token === existingToken) {
      room.white.connected = true;
      return {
        room: toPublicSnapshot(room),
        seatToken: existingToken,
        role: "w",
      };
    }
    if (room.black?.token === existingToken) {
      room.black.connected = true;
      return {
        room: toPublicSnapshot(room),
        seatToken: existingToken,
        role: "b",
      };
    }
  }

  const safeName = joinerName.trim().slice(0, 20) || "Friend";
  if (!room.white) {
    const token =
      existingToken && /^[a-f0-9]{48}$/.test(existingToken)
        ? existingToken
        : genToken();
    room.white = { token, name: safeName, connected: true };
    if (room.black) room.status = "playing";
    broadcast(room);
    return { room: toPublicSnapshot(room), seatToken: token, role: "w" };
  }
  if (!room.black) {
    const token =
      existingToken && /^[a-f0-9]{48}$/.test(existingToken)
        ? existingToken
        : genToken();
    room.black = { token, name: safeName, connected: true };
    if (room.white) room.status = "playing";
    broadcast(room);
    return { room: toPublicSnapshot(room), seatToken: token, role: "b" };
  }

  // Both seats filled -> clean Spectator view
  return { room: toPublicSnapshot(room), seatToken: null, role: "spectator" };
}

function resolveSeat(
  room: MultiplayerRoom,
  token?: string | null,
): "w" | "b" | null {
  if (!token) return null;
  if (room.white?.token === token) return "w";
  if (room.black?.token === token) return "b";
  return null;
}

type ChatResult =
  | { ok: true; matchId: string; chatRevision: number; messages: ChatMessage[] }
  | { ok: false; status: number; error: string };

function chatResult(room: MultiplayerRoom): ChatResult {
  return {
    ok: true,
    matchId: room.matchId,
    chatRevision: room.chatRevision ?? 0,
    messages: room.chatMessages ?? [],
  };
}

export function getRoomChat(code: string, seatToken: string): ChatResult {
  const room = load(code);
  if (!room) return { ok: false, status: 404, error: "Room not found" };
  if (!resolveSeat(room, seatToken))
    return { ok: false, status: 403, error: "Not seated in room" };
  return chatResult(room);
}

export function postRoomChat(params: {
  code: string;
  seatToken: string;
  matchId: unknown;
  clientId: unknown;
  text: unknown;
}): ChatResult {
  const { code, seatToken, matchId, clientId, text } = params;
  const message = typeof text === "string" ? text.trim() : "";
  const { result, room: changedRoom } = atomic<{
    result: ChatResult;
    room?: MultiplayerRoom;
  }>(() => {
    const room = load(code);
    if (!room)
      return { result: { ok: false, status: 404, error: "Room not found" } };
    const from = resolveSeat(room, seatToken);
    if (!from)
      return {
        result: { ok: false, status: 403, error: "Not seated in room" },
      };
    if (
      typeof matchId !== "string" ||
      typeof clientId !== "string" ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(clientId) ||
      !message ||
      message.length > 560 ||
      Array.from(message).length > 280 ||
      /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(message)
    )
      return {
        result: { ok: false, status: 400, error: "Invalid chat message" },
      };
    if (matchId !== room.matchId)
      return { result: { ok: false, status: 409, error: "Match has changed" } };

    const key = `${from}:${clientId}`;
    const ids = room.chatClientIds ?? [];
    if (ids.includes(key)) return { result: chatResult(room) };

    const at = Date.now();
    const messages = room.chatMessages ?? [];
    const recent = messages.filter(
      (entry) => entry.from === from && entry.at > at - 10_000,
    );
    if (recent.length >= 5)
      return {
        result: { ok: false, status: 429, error: "Too many chat messages" },
      };

    room.chatMessages = [
      ...messages.slice(-49),
      { id: genToken(), clientId, from, text: message, at },
    ];
    room.chatClientIds = [...ids.slice(-99), key];
    room.chatRevision = (room.chatRevision ?? 0) + 1;
    persist(room);
    return { result: chatResult(room), room };
  });
  if (changedRoom) notifyRoom(toPublicSnapshot(changedRoom));
  return result;
}

function move(params: {
  code: string;
  seatToken: string;
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
  clientRttMs?: number;
}): { ok: true; room: PublicRoomSnapshot } | { ok: false; error: string } {
  const room = load(params.code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.status !== "playing")
    return { ok: false, error: "Game is not active" };

  const seat = resolveSeat(room, params.seatToken);
  if (!seat) return { ok: false, error: "Spectators cannot move" };

  const now = Date.now();
  // Capped RTT lag compensation: credits at most one-way network latency (<= 400ms),
  // never exceeding actual elapsed time on the player's turn.
  const safeRtt =
    typeof params.clientRttMs === "number" &&
    Number.isFinite(params.clientRttMs)
      ? Math.max(0, Math.min(1000, Math.round(params.clientRttMs)))
      : 0;
  const turnElapsed =
    room.turnStartedAt !== null ? Math.max(0, now - room.turnStartedAt) : 0;
  const lagCompMs = Math.min(Math.round(safeRtt / 2), 400, turnElapsed);
  const effectiveNow =
    room.turnStartedAt !== null
      ? Math.max(room.turnStartedAt, now - lagCompMs)
      : now;

  syncClocks(room, effectiveNow);
  if (room.status !== "playing") {
    broadcast(room);
    return { ok: false, error: "Clock expired" };
  }

  const chess = new Chess();
  if (room.pgn) {
    chess.loadPgn(room.pgn);
  } else {
    chess.load(room.fen);
  }
  if (chess.turn() !== seat) return { ok: false, error: "Not your turn" };

  const moved = chess.move({
    from: params.from,
    to: params.to,
    promotion: params.promotion ?? "q",
  });
  if (!moved) return { ok: false, error: "Illegal move" };

  // Apply increment after move (only on timed games once clocks have started)
  const isTimed = room.whiteBaseMs > 0 || room.blackBaseMs > 0;
  if (isTimed && room.ply >= 2 && room.incrementMs > 0) {
    if (seat === "w") room.whiteMs += room.incrementMs;
    else room.blackMs += room.incrementMs;
  }

  room.fen = chess.fen();
  room.pgn = chess.pgn();
  room.ply += 1;
  room.lastMove = { from: moved.from, to: moved.to, san: moved.san };
  room.drawOfferFrom = null;

  if (chess.isCheckmate()) {
    room.status = "finished";
    room.winner = seat;
    room.termination = "Checkmate";
    room.turnStartedAt = null;
  } else if (chess.isStalemate()) {
    room.status = "finished";
    room.winner = "draw";
    room.termination = "Stalemate";
    room.turnStartedAt = null;
  } else if (chess.isThreefoldRepetition()) {
    room.status = "finished";
    room.winner = "draw";
    room.termination = "Threefold repetition";
    room.turnStartedAt = null;
  } else if (chess.isInsufficientMaterial()) {
    room.status = "finished";
    room.winner = "draw";
    room.termination = "Insufficient material";
    room.turnStartedAt = null;
  } else if (chess.isDraw()) {
    room.status = "finished";
    room.winner = "draw";
    room.termination = "Draw";
    room.turnStartedAt = null;
  } else if (isTimed && room.ply >= 2) {
    // Chess.com first-move grace: clocks begin ticking once both sides have played move 1
    room.turnStartedAt = now;
  }

  broadcast(room);
  return { ok: true, room: toPublicSnapshot(room) };
}

const ALLOWED_EMOTES = new Set([
  "Good luck!",
  "Nice move!",
  "GG",
  "Rematch?",
  "Oops!",
]);

function action(params: {
  code: string;
  seatToken: string;
  action:
    | "resign"
    | "offerDraw"
    | "acceptDraw"
    | "declineDraw"
    | "addTime"
    | "rematch"
    | "emote";
  emote?: string;
}): { ok: true; room: PublicRoomSnapshot } | { ok: false; error: string } {
  const room = load(params.code);
  if (!room) return { ok: false, error: "Room not found" };
  const seat = resolveSeat(room, params.seatToken);
  if (!seat) return { ok: false, error: "Not seated in room" };

  const now = Date.now();
  syncClocks(room, now);

  switch (params.action) {
    case "resign":
      if (room.status === "playing") {
        room.status = "finished";
        room.winner = seat === "w" ? "b" : "w";
        room.termination = `${seat === "w" ? "White" : "Black"} resigned`;
        room.turnStartedAt = null;
      }
      break;
    case "offerDraw":
      if (room.status === "playing") room.drawOfferFrom = seat;
      break;
    case "declineDraw":
      room.drawOfferFrom = null;
      break;
    case "acceptDraw":
      if (
        room.status === "playing" &&
        room.drawOfferFrom &&
        room.drawOfferFrom !== seat
      ) {
        room.status = "finished";
        room.winner = "draw";
        room.termination = "Draw by agreement";
        room.turnStartedAt = null;
        room.drawOfferFrom = null;
      }
      break;
    case "addTime":
      // Friendly Chess.com/Lichess +15s gift to opponent's clock!
      if (
        room.status === "playing" &&
        (room.whiteBaseMs > 0 || room.blackBaseMs > 0)
      ) {
        if (seat === "w") room.blackMs += 15_000;
        else room.whiteMs += 15_000;
      }
      break;
    case "rematch":
      if (room.status === "finished") {
        if (!room.rematchVotes.includes(seat)) {
          room.rematchVotes.push(seat);
        }
        if (room.rematchVotes.length >= 2) {
          // Swap colors cleanly and start fresh game in same room
          const prevWhite = room.white;
          room.white = room.black;
          room.black = prevWhite;
          const fresh = new Chess();
          room.matchId = genToken();
          room.fen = fresh.fen();
          room.pgn = "";
          room.ply = 0;
          room.lastMove = null;
          room.whiteMs = room.whiteBaseMs;
          room.blackMs = room.blackBaseMs;
          room.turnStartedAt = null;
          room.status = "playing";
          room.winner = null;
          room.termination = null;
          room.drawOfferFrom = null;
          room.rematchVotes = [];
          room.lastEmote = null;
          room.chatMessages = [];
          room.chatClientIds = [];
          room.chatRevision = (room.chatRevision ?? 0) + 1;
        }
      }
      break;
    case "emote":
      if (params.emote && ALLOWED_EMOTES.has(params.emote)) {
        room.lastEmote = { from: seat, text: params.emote, at: now };
      }
      break;
  }

  broadcast(room);
  return { ok: true, room: toPublicSnapshot(room) };
}

export function createRoom(params: Parameters<typeof create>[0]) {
  for (const n of [params.whiteBaseSec, params.blackBaseSec, params.incSec])
    if (!Number.isInteger(n) || n < 0 || n > 86400)
      throw Error("Invalid clock");
  return atomic(() => create(params));
}
export function joinRoom(...args: Parameters<typeof enter>) {
  return atomic(() => enter(...args));
}
export function applyRoomMove(params: Parameters<typeof move>[0]) {
  return atomic(() => move(params));
}
export function applyRoomAction(params: Parameters<typeof action>[0]) {
  return atomic(() => action(params));
}
