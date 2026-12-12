"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Chess, type Square } from "chess.js";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  Copy,
  Flag,
  Handshake,
  PlusCircle,
  SlidersHorizontal,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { ClockPill } from "@/components/ui/ClockPill";
import { SummaryReviewPanel } from "@/components/play/SummaryReviewPanel";
import type { PublicRoomSnapshot } from "@/lib/roomStore";
import { analyzePgn, type FullGameReview } from "@/engine/reviewEngine";
import { BOARD_THEMES } from "@/lib/tokens";
import { SPRINGS, getTieredTransition } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

function formatRoomCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

export default function FriendMatchPage() {
  const params = useParams<{ code: string }>();
  const rawCode = String(params.code ?? "").toUpperCase();
  const reduced = useEffectiveReducedMotion();

  const {
    boardTheme,
    showLegalDots,
    displayName,
    setBoardTheme,
    saveCompletedGame,
  } = useDesignStore();

  const [room, setRoom] = React.useState<PublicRoomSnapshot | null>(null);
  const [role, setRole] = React.useState<"w" | "b" | "spectator" | null>(null);
  const [seatToken, setSeatToken] = React.useState<string | null>(null);
  const [notFound, setNotFound] = React.useState(false);

  // Optimistic local FEN while server confirms move
  const [optimisticFen, setOptimisticFen] = React.useState<string | null>(null);

  // Smooth 60fps interpolated clocks
  const [displayWhiteMs, setDisplayWhiteMs] = React.useState(180_000);
  const [displayBlackMs, setDisplayBlackMs] = React.useState(180_000);
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);

  // Post-match automatic review (Fair-play: hidden until game finishes!)
  const [review, setReview] = React.useState<FullGameReview | null>(null);
  const [reviewPly, setReviewPly] = React.useState<number>(0);
  const [summaryOpen, setSummaryOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [confirmResign, setConfirmResign] = React.useState(false);
  const [flipped, setFlipped] = React.useState(false);

  const prevPlyRef = React.useRef<number>(0);
  const savedFinishedRef = React.useRef<string | null>(null);

  // 1. Join (or reconnect via anonymous localStorage token) on mount
  React.useEffect(() => {
    let active = true;
    const tokenKey = `tempo-room-token-${rawCode}`;
    const existing =
      typeof window !== "undefined" ? localStorage.getItem(tokenKey) : null;

    fetch(`/api/rooms/${rawCode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "join",
        name: displayName || "Friend",
        seatToken: existing,
      }),
    })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        setRoom(data.room);
        setRole(data.role);
        setSeatToken(data.seatToken);
        setDisplayWhiteMs(data.room.whiteMs);
        setDisplayBlackMs(data.room.blackMs);
        setClockOffsetMs(data.room.serverNow - Date.now());
        prevPlyRef.current = data.room.ply;
        if (data.seatToken) {
          try {
            localStorage.setItem(tokenKey, data.seatToken);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      });

    return () => {
      active = false;
    };
  }, [rawCode, displayName]);

  // 2. Real-time SSE stream subscription for sub-30ms move & clock delivery
  React.useEffect(() => {
    if (!room?.code) return;
    const es = new EventSource(`/api/rooms/${room.code}/stream`);

    es.onmessage = (ev) => {
      try {
        const snap: PublicRoomSnapshot = JSON.parse(ev.data);
        setOptimisticFen(null);
        setRoom(snap);
        setClockOffsetMs(snap.serverNow - Date.now());
        setDisplayWhiteMs(snap.whiteMs);
        setDisplayBlackMs(snap.blackMs);

        if (snap.ply > prevPlyRef.current) {
          const c = new Chess(snap.fen);
          if (c.inCheck()) soundEngine.play("check");
          else if (snap.lastMove?.san.includes("x")) soundEngine.play("capture");
          else soundEngine.play("move");
        }
        prevPlyRef.current = snap.ply;

        // If rematch reset the room, re-check seat color & clear review!
        if (snap.status === "playing" && snap.ply === 0) {
          setReview(null);
          setSummaryOpen(false);
          savedFinishedRef.current = null;
          // Refresh seat role after rematch color swap
          const stored = localStorage.getItem(`tempo-room-token-${snap.code}`);
          if (stored) {
            fetch(`/api/rooms/${snap.code}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "join",
                name: displayName || "Friend",
                seatToken: stored,
              }),
            })
              .then((r) => r.json())
              .then((d) => {
                if (d.role) setRole(d.role);
              })
              .catch(() => {});
          }
        }
      } catch {
        // ignore parse glitch
      }
    };

    return () => es.close();
  }, [room?.code, displayName]);

  // 3. Unlock full Match Summary automatically the instant the friend game finishes!
  React.useEffect(() => {
    if (!room || room.status !== "finished") return;
    if (savedFinishedRef.current === `${room.code}-${room.ply}`) return;
    savedFinishedRef.current = `${room.code}-${room.ply}`;

    const full = analyzePgn(room.pgn);
    setReview(full);
    setReviewPly(full.moves.length);
    soundEngine.play("victory");

    if (role === "w" || role === "b") {
      const oppName = role === "w" ? room.blackName ?? "Friend" : room.whiteName ?? "Friend";
      const result: "win" | "loss" | "draw" =
        room.winner === "draw" ? "draw" : room.winner === role ? "win" : "loss";
      saveCompletedGame({
        id: `friend-${room.code}-${Date.now()}`,
        createdAt: Date.now(),
        mode: "friend",
        opponentName: oppName,
        playerColor: role,
        result,
        termination: room.termination ?? "Finished",
        timeControlLabel: room.timeControlLabel,
        summaryModeUsed: "focus",
        pgn: room.pgn,
        playerAccuracy: role === "w" ? full.whiteAccuracy : full.blackAccuracy,
        opponentAccuracy: role === "w" ? full.blackAccuracy : full.whiteAccuracy,
        estimatedElo: role === "w" ? full.whiteEstimatedElo : full.blackEstimatedElo,
        openingName: full.openingName,
        brilliants:
          role === "w" ? full.whiteCounts.brilliant : full.blackCounts.brilliant,
        blunders:
          role === "w" ? full.whiteCounts.blunder : full.blackCounts.blunder,
      });
    }

    window.setTimeout(() => setSummaryOpen(true), 550);
  }, [room, role, saveCompletedGame]);

  // 4. Smooth 60fps local clock countdown synced to authoritative server timestamps
  React.useEffect(() => {
    if (!room || room.status !== "playing" || room.turnStartedAt === null) return;
    const isTimed = room.whiteBaseMs > 0 || room.blackBaseMs > 0;
    if (!isTimed) return;

    const turn = new Chess(room.fen).turn();
    let raf = 0;

    const tick = () => {
      const serverEst = Date.now() + clockOffsetMs;
      const elapsed = Math.max(0, serverEst - room.turnStartedAt!);
      if (turn === "w") {
        setDisplayWhiteMs(Math.max(0, room.whiteMs - elapsed));
        setDisplayBlackMs(room.blackMs);
      } else {
        setDisplayBlackMs(Math.max(0, room.blackMs - elapsed));
        setDisplayWhiteMs(room.whiteMs);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [room, clockOffsetMs]);

  const sendMove = async (
    from: Square,
    to: Square,
    promotion?: "q" | "r" | "b" | "n"
  ) => {
    if (!room || !seatToken || room.status !== "playing") return;
    if (role !== "w" && role !== "b") return;

    // Optimistic 0ms local render + sound
    const localChess = new Chess(room.fen);
    const localMove = localChess.move({ from, to, promotion: promotion ?? "q" });
    if (!localMove) return;

    setOptimisticFen(localChess.fen());
    if (localChess.inCheck()) soundEngine.play("check");
    else if (localMove.captured) soundEngine.play("capture");
    else soundEngine.play("move");

    try {
      const res = await fetch(`/api/rooms/${room.code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "move",
          seatToken,
          from,
          to,
          promotion,
        }),
      });
      if (!res.ok) {
        setOptimisticFen(null);
      }
    } catch {
      setOptimisticFen(null);
    }
  };

  const sendAction = async (
    action: "resign" | "offerDraw" | "acceptDraw" | "declineDraw" | "addTime" | "rematch"
  ) => {
    if (!room || !seatToken) return;
    soundEngine.play("click");
    await fetch(`/api/rooms/${room.code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "action", seatToken, action }),
    });
  };

  const handleCopyInvite = async () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/play/${rawCode}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback ignored
    }
    soundEngine.play("best");
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  if (notFound) {
    return (
      <div className="min-h-[100dvh] bg-[#111111] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h1 className="text-2xl font-extrabold">Match room not found</h1>
        <p className="text-sm text-[#A6A6B2] max-w-sm">
          That invite link may have expired or the room code was mistyped.
        </p>
        <Link
          href="/friends"
          className="btn-tactile-primary inline-flex items-center justify-center h-12 px-6 rounded-[16px] text-sm font-extrabold"
        >
          Create a new friend match
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-[100dvh] bg-[#180B3D] text-white/75 flex items-center justify-center text-sm font-semibold">
        Connecting to match {formatRoomCode(rawCode)}…
      </div>
    );
  }

  const baseOrientation: "w" | "b" = role === "b" ? "b" : "w";
  const orientation: "w" | "b" = flipped
    ? baseOrientation === "w"
      ? "b"
      : "w"
    : baseOrientation;

  const isTimed = room.whiteBaseMs > 0 || room.blackBaseMs > 0;
  const activeFen =
    review && room.status === "finished" && reviewPly < review.moves.length
      ? reviewPly === 0
        ? new Chess().fen()
        : review.moves[reviewPly - 1]?.fenAfter ?? room.fen
      : optimisticFen ?? room.fen;

  const turn = new Chess(activeFen).turn();
  const topColor: "w" | "b" = orientation === "w" ? "b" : "w";
  const bottomColor: "w" | "b" = orientation;
  const topName =
    topColor === "w" ? room.whiteName ?? "Waiting…" : room.blackName ?? "Waiting…";
  const bottomName =
    bottomColor === "w"
      ? room.whiteName ?? "Waiting…"
      : room.blackName ?? "Waiting…";

  const activeReviewMove =
    review && reviewPly > 0 ? review.moves[reviewPly - 1] ?? null : null;

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col"
      style={{ backgroundColor: "var(--arena-canvas)" }}
    >
      {/* Top Bar */}
      <header className="w-full max-w-[1140px] mx-auto flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <Link
            href="/friends"
            aria-label="Back to friends"
            className="focus-ring flex size-10 items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <ArrowLeft weight="bold" className="size-5" />
          </Link>
          <span
            className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 font-mono text-xs font-extrabold tracking-wider"
            style={{
              backgroundColor: "var(--arena-tier-pill)",
              color: "var(--arena-tier-ink)",
            }}
          >
            <UsersThree weight="fill" className="size-3.5" />
            {formatRoomCode(room.code)} · {room.timeControlLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label="Flip board"
            className="focus-ring flex size-10 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <ArrowsClockwise weight="bold" className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Board settings"
            className="focus-ring flex size-10 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SlidersHorizontal weight="bold" className="size-5" />
          </button>
        </div>
      </header>

      {/* Waiting Room Banner (until friend clicks link) */}
      {room.status === "waiting" && (
        <div className="mx-auto w-full max-w-[480px] px-4 py-3">
          <div
            className="rounded-[24px] p-5 border border-white/15 text-center space-y-4 shadow-2xl"
            style={{ backgroundColor: "var(--arena-sheet)" }}
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-[#17D674]/15 px-3 py-1 text-xs font-bold text-[#17D674]">
              <span className="size-2 rounded-full bg-[#17D674] animate-pulse" />
              Waiting for friend to join…
            </div>
            <div>
              <div className="text-xs font-semibold text-white/60">
                Share this code or link (zero login)
              </div>
              <div className="mt-1 font-mono text-3xl font-extrabold tracking-[0.18em] text-white">
                {formatRoomCode(room.code)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="btn-tactile-primary focus-ring w-full h-12 rounded-[14px] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check weight="bold" className="size-4" />
                  Invite Link Copied!
                </>
              ) : (
                <>
                  <Copy weight="bold" className="size-4" />
                  Copy Invite Link
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Draw Offer Banner */}
      {room.status === "playing" &&
        room.drawOfferFrom &&
        room.drawOfferFrom !== role &&
        (role === "w" || role === "b") && (
          <div className="mx-auto w-full max-w-[480px] px-4 pb-2">
            <div className="rounded-[16px] bg-white/10 border border-white/20 px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-white">
              <span>Your friend offered a draw</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendAction("acceptDraw")}
                  className="rounded-lg bg-[#17D674] px-3 py-1 text-[#0D1F14] font-extrabold cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => sendAction("declineDraw")}
                  className="rounded-lg bg-white/15 px-3 py-1 text-white cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Main Responsive Arena Stage */}
      <div className="flex-1 w-full max-w-[1140px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-center lg:gap-8 lg:px-6 lg:pb-6">
        <div className="flex flex-col w-full lg:w-[min(72vh,590px)] shrink-0">
          {/* Top Player Bar */}
          <div className="flex items-center justify-between px-4 lg:px-1 py-2">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-white/15 font-extrabold text-sm text-white">
                {(topName[0] ?? "F").toUpperCase()}
              </span>
              <div>
                <div className="text-sm font-bold text-white">{topName}</div>
                <div className="text-[11px] text-white/55">
                  {topColor === "w" ? "White" : "Black"}
                </div>
              </div>
            </div>
            {isTimed && (
              <ClockPill
                timeMs={topColor === "w" ? displayWhiteMs : displayBlackMs}
                active={
                  room.status === "playing" &&
                  room.turnStartedAt !== null &&
                  turn === topColor
                }
              />
            )}
          </div>

          {/* Full-Bleed Edge-to-Edge Anchored Board */}
          <TempoBoard
            fen={activeFen}
            orientation={orientation}
            interactive={room.status === "playing" && (role === "w" || role === "b")}
            allowedColor={role === "w" || role === "b" ? role : "w"}
            showLegalDots={showLegalDots}
            lastMove={
              activeReviewMove
                ? { from: activeReviewMove.from, to: activeReviewMove.to }
                : room.lastMove
                  ? { from: room.lastMove.from, to: room.lastMove.to }
                  : null
            }
            moveBadge={
              room.status === "finished" && activeReviewMove
                ? {
                    square: activeReviewMove.to,
                    classification: activeReviewMove.classification,
                    fxKey: reviewPly,
                  }
                : null
            }
            onMove={sendMove}
            className="lg:rounded-[12px] lg:shadow-2xl"
          />

          {/* Bottom Player Bar */}
          <div className="flex items-center justify-between px-4 lg:px-1 py-2.5">
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 items-center justify-center rounded-full font-extrabold text-sm"
                style={{
                  backgroundColor: "var(--arena-player-avatar)",
                  color: "var(--arena-player-avatar-ink)",
                }}
              >
                {(bottomName[0] ?? "Y").toUpperCase()}
              </span>
              <div>
                <div className="text-sm font-bold text-white">{bottomName}</div>
                <div className="text-[11px] text-white/55">
                  {role === "spectator"
                    ? "Spectating live"
                    : bottomColor === "w"
                      ? "White · You"
                      : "Black · You"}
                </div>
              </div>
            </div>
            {isTimed && (
              <ClockPill
                timeMs={bottomColor === "w" ? displayWhiteMs : displayBlackMs}
                active={
                  room.status === "playing" &&
                  room.turnStartedAt !== null &&
                  turn === bottomColor
                }
              />
            )}
          </div>

          {/* Bottom Action Controls */}
          <div className="flex items-center justify-between px-4 lg:px-1 pb-5 pt-2">
            {room.status === "playing" && (role === "w" || role === "b") ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirmResign) {
                      sendAction("resign");
                      setConfirmResign(false);
                    } else {
                      soundEngine.play("click");
                      setConfirmResign(true);
                    }
                  }}
                  className={cn(
                    "focus-ring h-10 px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer",
                    confirmResign
                      ? "bg-[#D94424] text-white"
                      : "bg-white/10 text-white/80 hover:text-white"
                  )}
                >
                  <Flag weight="fill" className="size-4" />
                  <span>{confirmResign ? "Confirm Resign" : "Resign"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => sendAction("offerDraw")}
                  className="focus-ring h-10 px-3 rounded-full bg-white/10 text-xs font-bold text-white/80 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Handshake weight="bold" className="size-4" />
                  <span>Draw</span>
                </button>
                {isTimed && (
                  <button
                    type="button"
                    onClick={() => sendAction("addTime")}
                    title="Give friend +15 seconds"
                    className="focus-ring h-10 px-3 rounded-full bg-white/10 text-xs font-bold text-[#17D674] hover:bg-white/15 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PlusCircle weight="bold" className="size-4" />
                    <span>+15s</span>
                  </button>
                )}
              </div>
            ) : room.status === "finished" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSummaryOpen(true)}
                  className="lg:hidden btn-tactile-primary focus-ring h-10 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ChartBar weight="bold" className="size-4" />
                  Match Summary
                </button>
                {(role === "w" || role === "b") && (
                  <button
                    type="button"
                    onClick={() => sendAction("rematch")}
                    className="btn-tactile-secondary focus-ring h-10 px-4 rounded-full text-xs font-bold cursor-pointer"
                  >
                    {room.rematchVotes.includes(role)
                      ? "Waiting for friend…"
                      : "Rematch (Swap)"}
                  </button>
                )}
              </div>
            ) : (
              <span className="text-xs text-white/50">
                Match starts when friend joins
              </span>
            )}

            {review && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={reviewPly <= 0}
                  onClick={() => setReviewPly((p) => Math.max(0, p - 1))}
                  aria-label="Previous move"
                  className="focus-ring flex size-10 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
                >
                  <CaretLeft weight="bold" className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={reviewPly >= review.moves.length}
                  onClick={() =>
                    setReviewPly((p) => Math.min(review.moves.length, p + 1))
                  }
                  aria-label="Next move"
                  className="focus-ring flex size-10 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
                >
                  <CaretRight weight="bold" className="size-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Companion Panel */}
        <aside
          className="hidden lg:flex w-[365px] max-h-[min(82vh,680px)] flex-col rounded-[26px] border border-white/10 overflow-hidden shadow-2xl"
          style={{ backgroundColor: "var(--arena-sheet)" }}
        >
          <div className="px-5 py-4 border-b border-white/[0.08]">
            <h2 className="text-base font-extrabold text-white">
              {room.status === "finished"
                ? "Post-Match Summary"
                : "Friend Match · Fair Play"}
            </h2>
            <p className="text-xs text-white/60">
              {room.status === "finished"
                ? room.termination
                : "Match Summary unlocks automatically when the game ends"}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            {review && room.status === "finished" ? (
              <SummaryReviewPanel
                review={review}
                playerColor={role === "b" ? "b" : "w"}
                activePly={reviewPly}
                onSelectPly={(ply) => setReviewPly(ply)}
                compact
              />
            ) : (
              <div className="space-y-3 text-xs text-white/65 leading-relaxed">
                <p>
                  Live evaluations and move badges stay hidden during friend matches so both players compete fairly.
                </p>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="btn-tactile-secondary focus-ring w-full h-10 rounded-[12px] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check weight="bold" className="size-4" /> : <Copy weight="bold" className="size-4" />}
                  {copiedLink ? "Link Copied!" : "Copy Invite / Spectator Link"}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Post-Game Summary Sheet */}
      <AnimatePresence>
        {summaryOpen && review && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
            <motion.button
              type="button"
              aria-label="Close summary"
              onClick={() => setSummaryOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 cursor-pointer"
              style={{ backgroundColor: "var(--arena-scrim)" }}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={getTieredTransition(SPRINGS.sheetRise, reduced)}
              className="relative z-10 w-full max-h-[84dvh] overflow-y-auto rounded-t-[28px] px-5 pt-3 pb-7 border-t border-white/10 space-y-4"
              style={{ backgroundColor: "var(--arena-sheet)" }}
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-white/25" />
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Match Summary
                  </h2>
                  <p className="text-xs text-white/65">{room.termination}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSummaryOpen(false)}
                  aria-label="Close"
                  className="focus-ring flex size-9 items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
                >
                  <X weight="bold" className="size-4" />
                </button>
              </div>
              <SummaryReviewPanel
                review={review}
                playerColor={role === "b" ? "b" : "w"}
                activePly={reviewPly}
                onSelectPly={(ply) => setReviewPly(ply)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Palette Sheet */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <motion.button
              type="button"
              onClick={() => setSettingsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 cursor-pointer"
              style={{ backgroundColor: "var(--arena-scrim)" }}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={getTieredTransition(SPRINGS.sheetRise, reduced)}
              className="relative z-10 w-full max-w-[420px] rounded-t-[28px] sm:rounded-[28px] p-5 border border-white/10 space-y-4"
              style={{ backgroundColor: "var(--arena-sheet)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">
                  Board Palette
                </h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="focus-ring flex size-8 items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
                >
                  <X weight="bold" className="size-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BOARD_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBoardTheme(t.id)}
                    className={cn(
                      "focus-ring flex items-center gap-2.5 rounded-[14px] p-2.5 border text-left cursor-pointer",
                      boardTheme === t.id
                        ? "border-[#6741FF] bg-[#6741FF]/20"
                        : "border-white/10 bg-black/20"
                    )}
                  >
                    <div className="grid grid-cols-2 grid-rows-2 size-7 shrink-0 rounded-[5px] overflow-hidden">
                      <span style={{ backgroundColor: t.lightSwatch }} />
                      <span style={{ backgroundColor: t.darkSwatch }} />
                      <span style={{ backgroundColor: t.darkSwatch }} />
                      <span style={{ backgroundColor: t.lightSwatch }} />
                    </div>
                    <span className="text-xs font-bold text-white truncate">
                      {t.shortName}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
