"use client";
import Link from "next/link";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  Copy,
  Play,
  SlidersHorizontal,
  Flag,
  Handshake,
} from "@phosphor-icons/react";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { Settings } from "@/components/shell/Settings";
import { Player } from "@/components/play/Player";
import {
  EmoteBubble,
  EmoteTray,
  EmoteTrigger,
  type ActiveEmote,
} from "@/components/play/EmoteReactions";
import { FriendChat, type ChatDraftRef } from "@/components/play/FriendChat";
import { DrawOfferBanner } from "@/components/play/DrawOfferBanner";
import {
  NamePromptModal,
  isPlaceholderDisplayName,
  useStoreHydrated,
} from "@/components/play/NamePromptModal";
import { Sheet } from "@/components/ui/Sheet";
import { GameFinish, useMateReplay } from "@/components/play/GameFinish";
import { SummaryReviewPanel } from "@/components/play/SummaryReviewPanel";
import {
  useDesignStore,
  type SavedGameRecord,
  type Side,
} from "@/store/useDesignStore";
import { computeMaterial } from "@/engine/chessEngine";
import { soundEngine } from "@/lib/sound";
import { apiUrl, friendInviteUrl } from "@/lib/api";
import {
  EMOTE_BURST_COOLDOWN_MS,
  EMOTE_BURST_LIMIT,
  EMOTE_BURST_WINDOW_MS,
  EMOTE_DISPLAY_MS,
  EMOTE_MIN_GAP_MS,
  EMOTE_STALE_MS,
  parseEmoteText,
} from "@/lib/emotes";
import type { PublicRoomSnapshot as Room } from "@/lib/roomStore";
type Role = Side | "spectator";
type Seat = { role: Role; seatToken: string | null; room: Room };
const makeToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");

export function FriendRoomView({ code: rawCode }: { code: string }) {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const s = useDesignStore(),
    save = s.saveCompletedGame,
    setDisplayName = s.setDisplayName;
  const hydrated = useStoreHydrated();
  const [identity, setIdentity] = useState<string | null>(null);
  const [preview, setPreview] = useState<Room | null>(null);
  const [needsName, setNeedsName] = useState(false);
  const [seat, setSeat] = useState<Seat | null>(null),
    [message, notify] = useState(""),
    [panel, show] = useState(""),
    [flip, setFlip] = useState(false),
    [pending, busy] = useState(false);
  const [optimistic, setOptimistic] = useState<{
    fen: string;
    lastMove: {
      from: Square;
      to: Square;
      san: string;
      promotion?: "q" | "r" | "b" | "n";
    };
    basePly: number;
  } | null>(null);
  const [time, tick] = useState(Date.now),
    offset = useRef(0),
    rttRef = useRef(0),
    latest = useRef<Room | null>(null);
  const [premove, setPremove] = useState<{ from: Square; to: Square } | null>(
    null,
  );
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [look, setLook] = useState<number | null>(null);
  const [toastChat, setToastChat] = useState<{
    id: string;
    from: "w" | "b";
    text: string;
  } | null>(null);
  const lastSeenChatId = useRef<string | null>(null);
  const [emoteTrayOpen, setEmoteTrayOpen] = useState(false);
  const [activeEmotes, setActiveEmotes] = useState<
    Record<Side, ActiveEmote | null>
  >({ w: null, b: null });
  const emoteTimers = useRef<Record<Side, number | undefined>>({
    w: undefined,
    b: undefined,
  });
  const seenEmoteKeys = useRef<Set<string>>(new Set());
  const lastEmoteMatchId = useRef<string | null>(null);
  const pendingLocalEmote = useRef<{
    from: Side;
    text: string;
    at: number;
  } | null>(null);
  const localEmoteBurst = useRef<number[]>([]);
  const [cooldown, setCooldown] = useState<{ until: number; total: number }>({
    until: 0,
    total: 0,
  });
  const [cooldownNow, setCooldownNow] = useState(Date.now);
  const emotesMuted = s.emotesMuted;
  const setConfigure = s.configure;
  const [retry, again] = useState(0);
  const draftRef: ChatDraftRef = useRef(null);
  const [connected, setConnected] = useState(true);
  const endpoint = apiUrl("/api/rooms/" + code);
  const room = seat?.room,
    role = seat?.role;
  useEffect(() => {
    if (!hydrated || identity !== null) return;
    const key = "tempo-room-token-" + code;
    let savedToken = "";
    try {
      savedToken = localStorage.getItem(key) || "";
    } catch {
      // restricted storage
    }
    if (savedToken || !isPlaceholderDisplayName(s.displayName)) {
      setNeedsName(false);
      setIdentity(s.displayName);
      return;
    }
    setNeedsName(true);
    let active = true;
    fetch(endpoint)
      .then(async (res) => {
        if (!res.ok) {
          throw Error(
            "This room is unavailable. Check the six-character code.",
          );
        }
        const data = (await res.json()) as { room?: Room };
        if (active && data.room) setPreview(data.room);
      })
      .catch((err) => {
        if (active) {
          setNeedsName(false);
          notify(err instanceof Error ? err.message : "Connection failed");
        }
      });
    return () => {
      active = false;
    };
  }, [hydrated, identity, code, s.displayName, endpoint]);
  useEffect(() => {
    if (!identity) return;
    let active = true,
      stream: EventSource | undefined;
    const key = "tempo-room-token-" + code;
    let token = "";
    try {
      token = localStorage.getItem(key) || "";
    } catch {
      // restricted storage
    }
    if (!token) token = makeToken();
    const joinName = identity;
    async function join() {
      try {
        const t0 = performance.now();
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "join",
            name: joinName,
            seatToken: token,
          }),
        });
        const sampleRtt = Math.min(1000, Math.max(0, performance.now() - t0));
        rttRef.current = rttRef.current
          ? rttRef.current * 0.6 + sampleRtt * 0.4
          : sampleRtt;
        if (!res.ok)
          throw Error(
            "This room is unavailable. Check the six-character code.",
          );
        const data: Seat = await res.json();
        if (!active) return;
        if (data.seatToken) {
          try {
            localStorage.setItem(key, data.seatToken);
          } catch {
            // ignore storage quota / private browsing errors
          }
        }
        latest.current = data.room;
        offset.current = data.room.serverNow - Date.now();
        tick(Date.now());
        setOptimistic(null);
        setPremove(null);
        setSeat(data);
        notify("");
        stream = new EventSource(endpoint + "/stream");
        stream.onerror = () => {
          if (active) {
            setConnected(false);
            notify("Reconnecting…");
          }
        };
        stream.onopen = () => {
          if (active) {
            setConnected(true);
            notify("");
          }
        };
        stream.onmessage = (e) => {
          if (!active) return;
          const next: Room = JSON.parse(e.data);
          if (latest.current?.matchId !== next.matchId) {
            stream?.close();
            again((n) => n + 1);
            return;
          }
          const current = latest.current;
          if (
            !current ||
            next.ply < current.ply ||
            next.chatRevision < current.chatRevision ||
            (current.status === "finished" && next.status === "playing")
          )
            return;
          if (next.ply > latest.current.ply) {
            const movedByOther =
              data.role === "spectator" ||
              (next.ply % 2 === 1 ? "w" : "b") !== data.role;
            if (movedByOther) {
              const probe = new Chess(next.fen);
              const san = next.lastMove?.san ?? "";
              soundEngine.play(
                probe.inCheck()
                  ? "check"
                  : san.includes("x")
                    ? "capture"
                    : san.startsWith("O-O")
                      ? "castle"
                      : "move",
              );
            }
          }
          setOptimistic((prev) =>
            prev && (next.status !== "playing" || next.ply > prev.basePly)
              ? null
              : prev,
          );
          latest.current = next;
          offset.current = next.serverNow - Date.now();
          tick(Date.now());
          setSeat({ ...data, room: next });
        };
      } catch (err) {
        if (active)
          notify(err instanceof Error ? err.message : "Connection failed");
      }
    }
    void join();
    return () => {
      active = false;
      stream?.close();
    };
  }, [endpoint, code, retry, identity]);
  useEffect(() => {
    if (!room?.turnStartedAt) return;
    const id = setInterval(() => tick(Date.now()), 100);
    return () => clearInterval(id);
  }, [room?.turnStartedAt]);
  useEffect(() => {
    const timers = emoteTimers.current;
    return () => {
      clearTimeout(timers.w);
      clearTimeout(timers.b);
    };
  }, []);
  useEffect(() => {
    if (cooldown.until <= Date.now()) return;
    setCooldownNow(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setCooldownNow(now);
      if (now >= cooldown.until) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [cooldown.until]);
  const showEmoteBubble = useCallback(
    (side: Side, text: string, id: string, playAudio: boolean) => {
      const parsed = parseEmoteText(text);
      if (!parsed) return;
      setActiveEmotes((prev) => ({ ...prev, [side]: { id, from: side, text } }));
      clearTimeout(emoteTimers.current[side]);
      emoteTimers.current[side] = window.setTimeout(() => {
        setActiveEmotes((prev) =>
          prev[side]?.id === id ? { ...prev, [side]: null } : prev,
        );
      }, EMOTE_DISPLAY_MS);
      if (playAudio) {
        soundEngine.playEmote(
          parsed.kind === "animated" ? parsed.meta.id : "taunt",
          side === role,
        );
      }
    },
    [role],
  );
  useEffect(() => {
    if (!room) return;
    if (lastEmoteMatchId.current !== room.matchId) {
      lastEmoteMatchId.current = room.matchId;
      seenEmoteKeys.current.clear();
      pendingLocalEmote.current = null;
      setEmoteTrayOpen(false);
      clearTimeout(emoteTimers.current.w);
      clearTimeout(emoteTimers.current.b);
      setActiveEmotes({ w: null, b: null });
    }
    const incoming = room.lastEmote;
    if (!incoming) return;
    const key =
      incoming.seq !== undefined
        ? `${room.matchId}:seq:${incoming.seq}`
        : `${room.matchId}:${incoming.from}:${incoming.at}:${incoming.text}`;
    if (seenEmoteKeys.current.has(key)) return;
    seenEmoteKeys.current.add(key);
    if (seenEmoteKeys.current.size > 30) {
      const oldest = seenEmoteKeys.current.values().next().value;
      if (oldest) seenEmoteKeys.current.delete(oldest);
    }
    if (room.serverNow - incoming.at > EMOTE_STALE_MS) return;
    const pending = pendingLocalEmote.current;
    if (
      pending &&
      pending.from === incoming.from &&
      pending.text === incoming.text &&
      Date.now() - pending.at < 8000
    ) {
      pendingLocalEmote.current = null;
      return;
    }
    if (role && role !== "spectator" && incoming.from !== role && emotesMuted) {
      return;
    }
    showEmoteBubble(incoming.from, incoming.text, key, true);
  }, [room, role, emotesMuted, showEmoteBubble]);
  const game = useMemo<SavedGameRecord | null>(() => {
    if (!room || room.status !== "finished" || !role) return null;
    const viewerSide: Side = role === "b" ? "b" : "w";
    return {
      id: "friend-" + room.matchId,
      mode: "friend",
      roomCode: code,
      createdAt: room.serverNow,
      opponentName:
        (viewerSide === "w" ? room.blackName : room.whiteName) || "Friend",
      playerColor: viewerSide,
      result:
        room.winner === "draw"
          ? "draw"
          : room.winner === viewerSide
            ? "win"
            : "loss",
      termination: room.termination ?? "Finished",
      timeControlLabel: room.timeControlLabel,
      summaryModeUsed: "focus",
      pgn: room.pgn,
      fen: room.fen,
    };
  }, [room, role, code]);
  useEffect(() => {
    if (game) {
      if (role !== "spectator") save(game);
      setPremove(null);
      show((current) => (current === "resign" ? "" : current));
    }
  }, [game, role, save]);
  const displayFen = optimistic?.fen ?? room?.fen;
  const displayLastMove = optimistic?.lastMove ?? room?.lastMove ?? null;
  const historyMoves = useMemo(() => {
    const c = new Chess();
    if (room?.pgn) {
      try {
        c.loadPgn(room.pgn);
      } catch {
        // fallback if pgn is empty
      }
    }
    const list = c.history({ verbose: true });
    if (optimistic && room && optimistic.basePly === room.ply) {
      try {
        const applied = c.move({
          from: optimistic.lastMove.from,
          to: optimistic.lastMove.to,
          promotion: optimistic.lastMove.promotion ?? "q",
        });
        if (applied) list.push(applied);
      } catch {
        // ignore
      }
    }
    return list;
  }, [room, optimistic]);
  const moveCount = historyMoves.length;
  const view = look !== null ? Math.min(look, moveCount) : moveCount;
  const live = look === null || view === moveCount;
  const viewedMove = view > 0 ? historyMoves[view - 1] : null;
  const boardFen = live
    ? (displayFen ?? room?.fen ?? new Chess().fen())
    : (viewedMove?.after ?? new Chess().fen());
  const boardLastMove = live ? displayLastMove : viewedMove;

  const toastTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const handleLatestChat = useCallback(
    (latestMsg: { id: string; from: "w" | "b"; text: string; at: number }) => {
      if (latestMsg.id === lastSeenChatId.current) return;
      lastSeenChatId.current = latestMsg.id;
      if (Date.now() + offset.current - latestMsg.at > 8_000) return;
      setToastChat({
        id: latestMsg.id,
        from: latestMsg.from,
        text: latestMsg.text,
      });
      clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => {
        setToastChat((cur) => (cur?.id === latestMsg.id ? null : cur));
      }, 4500);
    },
    [],
  );

  const chess = useMemo(() => new Chess(displayFen), [displayFen]);
  const material = useMemo(
    () => computeMaterial(new Chess(boardFen)),
    [boardFen],
  );
  const send = useCallback(
    async (data: Record<string, unknown>) => {
      if (!seat?.seatToken) return;
      const requestMatchId = latest.current?.matchId;
      notify("");
      if (data.type !== "move") busy(true);
      const t0 = performance.now();
      try {
        const payload =
          data.type === "move"
            ? {
                ...data,
                seatToken: seat.seatToken,
                clientRttMs: Math.round(rttRef.current),
              }
            : { ...data, seatToken: seat.seatToken };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const sampleRtt = Math.min(1000, Math.max(0, performance.now() - t0));
        rttRef.current = rttRef.current
          ? rttRef.current * 0.65 + sampleRtt * 0.35
          : sampleRtt;
        if (!response.ok) {
          setOptimistic(null);
          notify((await response.json()).error ?? "Please try again.");
        } else {
          const body = await response.json();
          if (body?.room) {
            if (body.room.matchId !== requestMatchId) {
              // Rejoin to pick up the new seat when a rematch swaps sides.
              again((n) => n + 1);
              return;
            }
            const current = latest.current;
            if (
              !current ||
              current.matchId !== requestMatchId ||
              body.room.ply < current.ply ||
              body.room.chatRevision < current.chatRevision ||
              (current.status === "finished" && body.room.status === "playing")
            )
              return;
            latest.current = body.room;
            offset.current = body.room.serverNow - Date.now();
            setOptimistic(null);
            setSeat((prev) => (prev ? { ...prev, room: body.room } : prev));
          }
        }
      } catch {
        setOptimistic(null);
        notify("Connection failed. Try again.");
      } finally {
        if (data.type !== "move") busy(false);
      }
    },
    [endpoint, seat?.seatToken],
  );
  const act = (action: string) => send({ type: "action", action });

  const sendEmote = useCallback(
    async (payload: string) => {
      if (!seat?.seatToken || !role || role === "spectator") return;
      const now = Date.now();
      if (cooldown.until > now) return;
      if (!parseEmoteText(payload)) return;

      const recent = localEmoteBurst.current.filter(
        (ts) => ts > now - EMOTE_BURST_WINDOW_MS,
      );
      recent.push(now);
      let nextDelay = EMOTE_MIN_GAP_MS;
      if (recent.length >= EMOTE_BURST_LIMIT) {
        nextDelay = EMOTE_BURST_COOLDOWN_MS;
        localEmoteBurst.current = [];
      } else {
        localEmoteBurst.current = recent;
      }
      setCooldown({ until: now + nextDelay, total: nextDelay });
      setCooldownNow(now);
      setEmoteTrayOpen(false);

      const localId = `local-${now}-${Math.random().toString(36).slice(2, 7)}`;
      pendingLocalEmote.current = { from: role, text: payload, at: now };
      showEmoteBubble(role, payload, localId, true);

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "action",
            action: "emote",
            emote: payload,
            seatToken: seat.seatToken,
          }),
        });
        if (res.status === 429) {
          const data = (await res.json().catch(() => null)) as {
            retryAfterMs?: number;
          } | null;
          const retryMs = Math.max(
            EMOTE_MIN_GAP_MS,
            Math.min(10_000, data?.retryAfterMs ?? EMOTE_MIN_GAP_MS),
          );
          setCooldown({ until: Date.now() + retryMs, total: retryMs });
          setCooldownNow(Date.now());
          pendingLocalEmote.current = null;
        } else if (!res.ok) {
          pendingLocalEmote.current = null;
        }
      } catch {
        pendingLocalEmote.current = null;
      }
    },
    [seat?.seatToken, role, cooldown.until, endpoint, showEmoteBubble],
  );

  const playMove = useCallback(
    (from: Square, to: Square, promotion?: "q" | "r" | "b" | "n") => {
      if (room?.status !== "playing") return;
      const probe = new Chess(room.fen);
      let applied = null;
      try {
        applied = probe.move({ from, to, promotion: promotion ?? "q" });
      } catch {
        return;
      }
      if (!applied) return;
      // Optimistically animate the piece & play sound with zero perceived latency!
      setOptimistic({
        fen: probe.fen(),
        lastMove: {
          from: applied.from,
          to: applied.to,
          san: applied.san,
          promotion: applied.promotion as "q" | "r" | "b" | "n" | undefined,
        },
        basePly: room.ply,
      });
      soundEngine.play(
        probe.inCheck()
          ? "check"
          : applied.captured
            ? "capture"
            : applied.isKingsideCastle() || applied.isQueensideCastle()
              ? "castle"
              : "move",
      );
      void send({ type: "move", from, to, promotion });
    },
    [room, send],
  );

  // Execute queued premove immediately once it becomes our turn
  useEffect(() => {
    if (
      !premove ||
      !room ||
      room.status !== "playing" ||
      !role ||
      role === "spectator" ||
      optimistic
    )
      return;
    if (chess.turn() !== role) return;
    const queued = premove;
    setPremove(null);
    const probe = new Chess(room.fen);
    try {
      const legal = probe.move({
        from: queued.from,
        to: queued.to,
        promotion: "q",
      });
      if (legal) {
        playMove(
          queued.from,
          queued.to,
          legal.promotion as "q" | "r" | "b" | "n" | undefined,
        );
      }
    } catch {
      // Premove became illegal after opponent's move — silently cleared
    }
  }, [premove, room, role, optimistic, chess, playMove]);
  const replay = useMateReplay(game);
  const formattedCode =
    code.length === 6 ? `${code.slice(0, 3)}–${code.slice(3)}` : code;
  if (!room || !role) {
    const hostName = preview?.whiteName || preview?.blackName || "";
    const isSpectateJoin = Boolean(preview && preview.status !== "waiting");
    const promptTitle = isSpectateJoin
      ? `Watch ${preview?.whiteName || "White"} vs ${preview?.blackName || "Black"}`
      : hostName
        ? `Play ${hostName}`
        : "Join match";
    const promptSubtitle = preview?.timeControlLabel
      ? `${preview.timeControlLabel} · Enter your name to take your seat.`
      : "Enter your name so your friend knows who joined.";

    return (
      <div className="loading">
        <p>
          {message
            ? message
            : needsName
              ? "Waiting for your name…"
              : "Joining game…"}
        </p>
        {message && (
          <button
            className="primary"
            onClick={() => {
              notify("");
              if (identity) again((n) => n + 1);
              else setIdentity(null);
            }}
          >
            Retry
          </button>
        )}
        <Link href="/friends">Back to friends</Link>
        <NamePromptModal
          open={needsName && !message}
          eyebrow={`MATCH INVITE · ${formattedCode}`}
          title={promptTitle}
          subtitle={promptSubtitle}
          submitLabel={isSpectateJoin ? "Enter room" : "Join match"}
          secondaryLabel={isSpectateJoin ? "Watch without name" : undefined}
          onSubmit={(chosenName) => {
            setDisplayName(chosenName);
            setNeedsName(false);
            setIdentity(chosenName);
          }}
          onDismiss={
            isSpectateJoin
              ? () => {
                  setNeedsName(false);
                  setIdentity("Spectator");
                }
              : undefined
          }
        />
      </div>
    );
  }
  const player = role !== "spectator",
    playing = room.status === "playing",
    turn = chess.turn();
  const bottom = (role === "b") !== flip ? "b" : "w";
  const moveList = (
    <div className="desktop-moves move-list friend-moves">
      {!moveCount ? (
        <p>White to move</p>
      ) : (
        historyMoves.map((m, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={view === i + 1}
            onClick={() => setLook(i + 1 === moveCount ? null : i + 1)}
          >
            {i % 2 === 0 && <small>{i / 2 + 1}.</small>}
            {m.san}
          </button>
        ))
      )}
    </div>
  );
  const chat =
    role !== "spectator" && seat?.seatToken && room.status !== "waiting" ? (
      <FriendChat
        key={room.matchId}
        room={room}
        seatToken={seat.seatToken}
        side={role}
        serverTime={time + offset.current}
        connected={connected}
        draftRef={draftRef}
        onLatestMessage={handleLatestChat}
      >
        {playing ? moveList : null}
      </FriendChat>
    ) : null;
  const finishActions = game && role !== "spectator" && (
    <>
      <button
        className="primary"
        disabled={pending || room.rematchVotes.includes(role)}
        onClick={() => act("rematch")}
      >
        {room.rematchVotes.includes(role) ? "Waiting for friend" : "Rematch"}
      </button>
      <Link href="/" className="sub">
        Home
      </Link>
      {chat}
      {message && <p role="status">{message}</p>}
    </>
  );
  if (game && reviewId === game.id)
    return (
      <SummaryReviewPanel
        game={game}
        key={game.id}
        roomContext={
          seat?.seatToken
            ? { code, seatToken: seat.seatToken, matchId: room.matchId }
            : undefined
        }
      >
        {finishActions}
      </SummaryReviewPanel>
    );
  const cooldownMs = Math.max(0, cooldown.until - cooldownNow);
  const cooldownProgress =
    cooldown.total > 0 && cooldownMs > 0 ? cooldownMs / cooldown.total : 0;
  function row(color: Side, placement: "top" | "bottom") {
    if (!room) return null;
    const ms = color === "w" ? room.whiteMs : room.blackMs;
    const elapsed =
      room.turnStartedAt && turn === color
        ? Math.max(0, time + offset.current - room.turnStartedAt)
        : 0;
    const displayName =
      (color === "w" ? room.whiteName : room.blackName) || "Waiting…";
    const isLocalPlayer =
      role !== "spectator" && role === color && room.status !== "waiting";
    const activeEmote = activeEmotes[color];
    return (
      <Player
        name={displayName}
        side={color}
        active={playing && color === turn}
        time={
          room.whiteBaseMs > 0 || room.blackBaseMs > 0
            ? Math.max(0, ms - elapsed)
            : undefined
        }
        captured={
          color === "w" ? material.whiteCaptured : material.blackCaptured
        }
        advantage={
          color === "w" ? material.whiteAdvantage : -material.whiteAdvantage
        }
        chatBubble={
          !activeEmote && toastChat && toastChat.from === color
            ? { id: toastChat.id, text: toastChat.text }
            : null
        }
        elevated={isLocalPlayer && emoteTrayOpen}
        overlay={
          <>
            <EmoteBubble
              emote={activeEmote}
              placement={placement}
              senderName={displayName}
            />
            {isLocalPlayer && (
              <EmoteTray
                open={emoteTrayOpen}
                side={color}
                placement={placement}
                finished={room.status === "finished"}
                muted={emotesMuted}
                cooldownMs={cooldownMs}
                onToggleMute={() => {
                  const nextMuted = !emotesMuted;
                  setConfigure({ emotesMuted: nextMuted });
                  if (nextMuted) {
                    const opp: Side = color === "w" ? "b" : "w";
                    clearTimeout(emoteTimers.current[opp]);
                    setActiveEmotes((prev) => ({ ...prev, [opp]: null }));
                  }
                }}
                onSend={(payload) => void sendEmote(payload)}
                onClose={() => setEmoteTrayOpen(false)}
              />
            )}
          </>
        }
        action={
          isLocalPlayer ? (
            <EmoteTrigger
              open={emoteTrayOpen}
              muted={emotesMuted}
              cooldownProgress={cooldownProgress}
              onToggle={() => {
                setCooldownNow(Date.now());
                setEmoteTrayOpen((v) => !v);
              }}
            />
          ) : null
        }
      />
    );
  }
  const drawBannerKind: "incoming" | "outgoing" | null =
    playing && player && room.drawOfferFrom
      ? room.drawOfferFrom === role
        ? "outgoing"
        : "incoming"
      : null;
  const opponentName =
    (role === "w" ? room.blackName : room.whiteName) || "Friend";

  return (
    <div className="match">
      <DrawOfferBanner
        kind={drawBannerKind}
        opponentName={opponentName}
        busy={pending}
        onAccept={() => void act("acceptDraw")}
        onDecline={() => void act("declineDraw")}
      />
      <header className="match-head">
        <Link className="icon" href="/friends" aria-label="Back to friends">
          <ArrowLeft />
        </Link>
        <strong>
          {code.slice(0, 3)}–{code.slice(3)} · {room.timeControlLabel}
        </strong>
        <button
          className="icon"
          aria-label="Settings"
          onClick={() => show("settings")}
        >
          <SlidersHorizontal />
        </button>
      </header>
      <main className="match-body">
        <div className="game-board">
          {row(bottom === "w" ? "b" : "w", "top")}
          <div
            className="board-frame"
            onPointerDownCapture={() => {
              if (!live) setLook(null);
            }}
          >
            <TempoBoard
              fen={replay.before ?? boardFen}
              orientation={bottom}
              interactive={live && playing && turn === role}
              allowPremove={live && playing && player}
              premove={premove}
              onPremove={setPremove}
              allowedColor={role === "spectator" ? "both" : role}
              lastMove={replay.before ? null : boardLastMove}
              showLegalDots={s.showLegalDots}
              onMove={(from: Square, to: Square, promotion) =>
                playMove(from, to, promotion)
              }
            />
          </div>
          {row(bottom, "bottom")}
        </div>
        {game ? (
          <GameFinish
            key={game.id}
            game={game}
            san={room.lastMove?.san}
            replay={replay}
            spectating={role === "spectator"}
            whitePlayer={{ name: room.whiteName || "White" }}
            blackPlayer={{ name: room.blackName || "Black" }}
            onReview={() => setReviewId(game.id)}
          >
            {finishActions}
          </GameFinish>
        ) : (
          <aside className="match-panel">
            <div className="line">
              <strong aria-live="polite">
                {!live
                  ? `Reviewing move ${view}`
                  : room.status === "waiting"
                    ? "Waiting for a friend"
                    : !playing
                      ? room.termination
                      : !player
                        ? "Spectating"
                        : turn === role
                          ? "Your move"
                          : "Friend’s move"}
              </strong>
              <span
                className="engine-pill"
                title={connected ? "Live connection active" : "Reconnecting"}
              >
                {connected ? "Live" : "Reconnecting…"}
              </span>
              <button
                className="icon"
                onClick={() => setFlip(!flip)}
                aria-label="Flip board"
              >
                <ArrowsClockwise />
              </button>
            </div>
            {!live && (
              <button
                type="button"
                className="primary w-full"
                onClick={() => setLook(null)}
              >
                <Play weight="fill" />
                Return to live game
              </button>
            )}
            {room.status === "waiting" && (
              <button
                className="primary"
                onClick={async () => {
                  const inviteLink = friendInviteUrl(code, location.origin);
                  try {
                    await navigator.clipboard.writeText(inviteLink);
                    notify("Link copied");
                  } catch {
                    notify(inviteLink);
                  }
                }}
              >
                <Copy />
                Copy invite link
              </button>
            )}
            <p role="status" hidden={!message && !premove}>
              {message ||
                (premove ? "Premove queued · tap or right-click to cancel" : "")}
            </p>
            {chat ?? (room.status !== "waiting" && moveList)}
            {player && playing && (
              <div className="match-controls">
                <button
                  className="icon"
                  aria-label="Resign"
                  title="Resign"
                  onClick={() => show("resign")}
                >
                  <Flag />
                </button>
                <button
                  className="icon"
                  aria-label="Offer draw"
                  title="Offer draw"
                  disabled={!!room.drawOfferFrom}
                  onClick={() => act("offerDraw")}
                >
                  <Handshake />
                </button>
                {(room.whiteBaseMs > 0 || room.blackBaseMs > 0) && (
                  <button
                    type="button"
                    className="sub"
                    onClick={() => act("addTime")}
                  >
                    +15s
                  </button>
                )}
                <button
                  className="icon prev"
                  aria-label="Previous move"
                  disabled={view === 0}
                  onClick={() => setLook(Math.max(0, view - 1))}
                >
                  <CaretLeft />
                </button>
                <button
                  className="icon"
                  aria-label="Next move"
                  disabled={live}
                  onClick={() =>
                    setLook(view + 1 >= moveCount ? null : view + 1)
                  }
                >
                  <CaretRight />
                </button>
              </div>
            )}
          </aside>
        )}
      </main>
      {panel === "settings" && <Settings close={() => show("")} />}
      {panel === "resign" && (
        <Sheet title="Resign this game?" close={() => show("")}>
          <button
            className="primary w-full"
            onClick={() => {
              show("");
              void act("resign");
            }}
          >
            Confirm resignation
          </button>
        </Sheet>
      )}
    </div>
  );
}
