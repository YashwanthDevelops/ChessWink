import { Chess, type Square } from "chess.js";

export interface RoomPlayer {
  token: string;
  name: string;
  connected: boolean;
}

export interface MultiplayerRoom {
  code: string;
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
}

export interface PublicRoomSnapshot {
  code: string;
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
  drawOfferFrom: "w" | "b" | null;
  winner: "w" | "b" | "draw" | null;
  termination: string | null;
  rematchVotes: ("w" | "b")[];
}

type Listener = (snapshot: PublicRoomSnapshot) => void;

interface GlobalStore {
  rooms: Map<string, MultiplayerRoom>;
  listeners: Map<string, Set<Listener>>;
}

const g = globalThis as unknown as { __tempoRoomStore?: GlobalStore };
if (!g.__tempoRoomStore) {
  g.__tempoRoomStore = {
    rooms: new Map(),
    listeners: new Map(),
  };
}
const store = g.__tempoRoomStore;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function genCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

function genToken(): string {
  return (
    Math.random().toString(36).slice(2) +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2)
  );
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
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
    drawOfferFrom: room.drawOfferFrom,
    winner: room.winner,
    termination: room.termination,
    rematchVotes: room.rematchVotes,
  };
}

function broadcast(room: MultiplayerRoom) {
  const set = store.listeners.get(room.code);
  if (!set || set.size === 0) return;
  const snap = toPublicSnapshot(room);
  for (const fn of set) {
    try {
      fn(snap);
    } catch {
      // ignore disconnected listener
    }
  }
}

export function subscribeRoom(code: string, listener: Listener): () => void {
  const norm = normalizeCode(code);
  let set = store.listeners.get(norm);
  if (!set) {
    set = new Set();
    store.listeners.set(norm, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

export function getRoom(rawCode: string): MultiplayerRoom | null {
  return store.rooms.get(normalizeCode(rawCode)) ?? null;
}

export function createRoom(params: {
  creatorName: string;
  side: "white" | "black" | "random";
  whiteBaseSec: number;
  blackBaseSec: number;
  incSec: number;
  timeControlLabel: string;
}): { room: PublicRoomSnapshot; seatToken: string; color: "w" | "b" } {
  let code = genCode();
  while (store.rooms.has(code)) code = genCode();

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
  };

  store.rooms.set(code, room);
  return { room: toPublicSnapshot(room), seatToken: token, color };
}

export function joinRoom(
  rawCode: string,
  joinerName: string,
  existingToken?: string | null
): {
  room: PublicRoomSnapshot;
  seatToken: string | null;
  role: "w" | "b" | "spectator";
} | null {
  const room = getRoom(rawCode);
  if (!room) return null;

  // Seamless reconnect via anonymous seatToken
  if (existingToken) {
    if (room.white?.token === existingToken) {
      room.white.connected = true;
      return { room: toPublicSnapshot(room), seatToken: existingToken, role: "w" };
    }
    if (room.black?.token === existingToken) {
      room.black.connected = true;
      return { room: toPublicSnapshot(room), seatToken: existingToken, role: "b" };
    }
  }

  const safeName = joinerName.trim().slice(0, 20) || "Friend";
  if (!room.white) {
    const token = genToken();
    room.white = { token, name: safeName, connected: true };
    if (room.black) room.status = "playing";
    broadcast(room);
    return { room: toPublicSnapshot(room), seatToken: token, role: "w" };
  }
  if (!room.black) {
    const token = genToken();
    room.black = { token, name: safeName, connected: true };
    if (room.white) room.status = "playing";
    broadcast(room);
    return { room: toPublicSnapshot(room), seatToken: token, role: "b" };
  }

  // Both seats filled -> clean Spectator view
  return { room: toPublicSnapshot(room), seatToken: null, role: "spectator" };
}

function resolveSeat(room: MultiplayerRoom, token?: string | null): "w" | "b" | null {
  if (!token) return null;
  if (room.white?.token === token) return "w";
  if (room.black?.token === token) return "b";
  return null;
}

export function applyRoomMove(params: {
  code: string;
  seatToken: string;
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
}): { ok: true; room: PublicRoomSnapshot } | { ok: false; error: string } {
  const room = getRoom(params.code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.status !== "playing") return { ok: false, error: "Game is not active" };

  const seat = resolveSeat(room, params.seatToken);
  if (!seat) return { ok: false, error: "Spectators cannot move" };

  const now = Date.now();
  syncClocks(room, now);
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

export function applyRoomAction(params: {
  code: string;
  seatToken: string;
  action: "resign" | "offerDraw" | "acceptDraw" | "declineDraw" | "addTime" | "rematch";
}): { ok: true; room: PublicRoomSnapshot } | { ok: false; error: string } {
  const room = getRoom(params.code);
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
      if (room.status === "playing" && room.drawOfferFrom && room.drawOfferFrom !== seat) {
        room.status = "finished";
        room.winner = "draw";
        room.termination = "Draw by agreement";
        room.turnStartedAt = null;
        room.drawOfferFrom = null;
      }
      break;
    case "addTime":
      // Friendly Chess.com/Lichess +15s gift to opponent's clock!
      if (room.status === "playing" && (room.whiteBaseMs > 0 || room.blackBaseMs > 0)) {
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
        }
      }
      break;
  }

  broadcast(room);
  return { ok: true, room: toPublicSnapshot(room) };
}
