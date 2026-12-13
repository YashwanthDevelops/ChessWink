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
import { FriendChat, type ChatDraftRef } from "@/components/play/FriendChat";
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
    save = s.saveCompletedGame;
  const [identity] = useState(s.displayName);
  const [seat, setSeat] = useState<Seat | null>(null),
    [message, notify] = useState(""),
    [panel, show] = useState(""),
    [flip, setFlip] = useState(false),
    [pending, busy] = useState(false);
  const [optimistic, setOptimistic] = useState<{
    fen: string;
    lastMove: { from: Square; to: Square; san: string };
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
  const [retry, again] = useState(0);
  const draftRef: ChatDraftRef = useRef(null);
  const [connected, setConnected] = useState(true);
  const endpoint = apiUrl("/api/rooms/" + code);
  const room = seat?.room,
    role = seat?.role;
  useEffect(() => {
    let active = true,
      stream: EventSource | undefined;
    const key = "tempo-room-token-" + code;
    const token = localStorage.getItem(key) || makeToken();
    localStorage.setItem(key, token);
    async function join() {
      try {
        const t0 = performance.now();
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "join",
            name: identity,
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
        if (data.seatToken) localStorage.setItem(key, data.seatToken);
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
  const game = useMemo<SavedGameRecord | null>(() => {
    if (!room || room.status !== "finished" || !role || role === "spectator")
      return null;
    return {
      id: "friend-" + room.matchId,
      mode: "friend",
      createdAt: room.serverNow,
      opponentName:
        (role === "w" ? room.blackName : room.whiteName) || "Friend",
      playerColor: role,
      result:
        room.winner === "draw" ? "draw" : room.winner === role ? "win" : "loss",
      termination: room.termination ?? "Finished",
      timeControlLabel: room.timeControlLabel,
      summaryModeUsed: "focus",
      pgn: room.pgn,
      fen: room.fen,
    };
  }, [room, role]);
  useEffect(() => {
    if (game) {
      save(game);
      setPremove(null);
      show((current) => (current === "resign" ? "" : current));
    }
  }, [game, save]);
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
          promotion: "q",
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
        lastMove: { from: applied.from, to: applied.to, san: applied.san },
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
  if (!room || !role)
    return (
      <div className="loading">
        <p>{message || "Joining game…"}</p>
        {message && (
          <button className="primary" onClick={() => again((n) => n + 1)}>
            Retry
          </button>
        )}
        <Link href="/friends">Back to friends</Link>
      </div>
    );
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
      <SummaryReviewPanel game={game} key={game.id}>
        {finishActions}
      </SummaryReviewPanel>
    );
  function row(color: Side) {
    if (!room) return null;
    const ms = color === "w" ? room.whiteMs : room.blackMs;
    const elapsed =
      room.turnStartedAt && turn === color
        ? Math.max(0, time + offset.current - room.turnStartedAt)
        : 0;
    return (
      <Player
        name={(color === "w" ? room.whiteName : room.blackName) || "Waiting…"}
        side={color}
        active={playing && color === turn}
        time={room.whiteBaseMs ? Math.max(0, ms - elapsed) : undefined}
        captured={
          color === "w" ? material.whiteCaptured : material.blackCaptured
        }
        advantage={
          color === "w" ? material.whiteAdvantage : -material.whiteAdvantage
        }
        chatBubble={
          toastChat && toastChat.from === color
            ? { id: toastChat.id, text: toastChat.text }
            : null
        }
      />
    );
  }
  return (
    <div className="match">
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
          {row(bottom === "w" ? "b" : "w")}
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
          {row(bottom)}
        </div>
        {game ? (
          <GameFinish
            key={game.id}
            game={game}
            san={room.lastMove?.san}
            replay={replay}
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
                (premove ? "Premove queued · right-click to cancel" : "")}
            </p>
            {playing &&
              room.drawOfferFrom &&
              player &&
              (room.drawOfferFrom === role ? (
                <p>Draw offered</p>
              ) : (
                <div className="flex gap-2">
                  <button className="primary" onClick={() => act("acceptDraw")}>
                    Accept draw
                  </button>
                  <button className="sub" onClick={() => act("declineDraw")}>
                    Decline
                  </button>
                </div>
              ))}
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
                {room.whiteBaseMs > 0 && (
                  <button className="sub" onClick={() => act("addTime")}>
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
