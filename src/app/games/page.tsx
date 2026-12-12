"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  CaretLeft,
  CaretRight,
  ChartLineUp,
  Crown,
  Robot,
  UsersThree,
} from "@phosphor-icons/react";
import { AppShell } from "@/components/shell/AppShell";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { SummaryReviewPanel } from "@/components/play/SummaryReviewPanel";
import { analyzePgn, type FullGameReview } from "@/engine/reviewEngine";
import { useDesignStore, type SavedGameRecord } from "@/store/useDesignStore";
import { soundEngine } from "@/lib/sound";

function GamesInner() {
  const searchParams = useSearchParams();
  const savedGames = useDesignStore((s) => s.savedGames);
  const showLegalDots = useDesignStore((s) => s.showLegalDots);

  const initialReviewId = searchParams.get("review");
  const [selected, setSelected] = React.useState<SavedGameRecord | null>(
    () => savedGames.find((g) => g.id === initialReviewId) ?? null
  );
  const [review, setReview] = React.useState<FullGameReview | null>(null);
  const [ply, setPly] = React.useState(0);

  React.useEffect(() => {
    if (!selected) {
      setReview(null);
      return;
    }
    const r = analyzePgn(selected.pgn);
    setReview(r);
    setPly(r.moves.length);
  }, [selected]);

  if (selected && review) {
    const activeMove = ply > 0 ? review.moves[ply - 1] ?? null : null;
    const fen = activeMove ? activeMove.fenAfter : new Chess().fen();

    return (
      <div
        className="min-h-[100dvh] w-full flex flex-col"
        style={{ backgroundColor: "var(--arena-canvas)" }}
      >
        <header className="w-full max-w-[1140px] mx-auto flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.play("click");
                setSelected(null);
              }}
              aria-label="Back to all games"
              className="focus-ring flex size-10 items-center justify-center rounded-full text-white hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft weight="bold" className="size-5" />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-white">
                vs. {selected.opponentName}
              </h1>
              <p className="text-xs text-white/65">
                {selected.result.toUpperCase()} · {selected.termination} ·{" "}
                {review.openingName}
              </p>
            </div>
          </div>
        </header>

        <div className="flex-1 w-full max-w-[1140px] mx-auto flex flex-col lg:flex-row lg:items-start lg:justify-center lg:gap-8 lg:px-6 pb-8">
          <div className="w-full lg:w-[min(70vh,560px)] shrink-0 space-y-3">
            <TempoBoard
              fen={fen}
              orientation={selected.playerColor}
              interactive={false}
              showLegalDots={showLegalDots}
              lastMove={
                activeMove ? { from: activeMove.from, to: activeMove.to } : null
              }
              moveBadge={
                activeMove
                  ? {
                      square: activeMove.to,
                      classification: activeMove.classification,
                      fxKey: ply,
                    }
                  : null
              }
              arrows={
                activeMove &&
                activeMove.bestMoveFrom &&
                activeMove.bestMoveTo &&
                ["blunder", "mistake", "miss"].includes(
                  activeMove.classification
                )
                  ? [
                      {
                        from: activeMove.bestMoveFrom,
                        to: activeMove.bestMoveTo,
                        color: "rgba(255,255,255,0.92)",
                      },
                    ]
                  : []
              }
              className="lg:rounded-[14px] lg:shadow-2xl"
            />
            <div className="flex items-center justify-center gap-3 px-4">
              <button
                type="button"
                disabled={ply <= 0}
                onClick={() => setPly((p) => Math.max(0, p - 1))}
                className="focus-ring flex size-11 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
              >
                <CaretLeft weight="bold" className="size-5" />
              </button>
              <span className="font-mono text-xs font-bold text-white/75 tabular-nums">
                Move {ply} / {review.moves.length}
              </span>
              <button
                type="button"
                disabled={ply >= review.moves.length}
                onClick={() =>
                  setPly((p) => Math.min(review.moves.length, p + 1))
                }
                className="focus-ring flex size-11 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-35 cursor-pointer"
              >
                <CaretRight weight="bold" className="size-5" />
              </button>
            </div>
          </div>

          <div
            className="w-full lg:w-[390px] mt-4 lg:mt-0 rounded-t-[28px] lg:rounded-[26px] p-5 border border-white/10"
            style={{ backgroundColor: "var(--arena-sheet)" }}
          >
            <SummaryReviewPanel
              review={review}
              playerColor={selected.playerColor}
              activePly={ply}
              onSelectPly={(p) => setPly(p)}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[900px] px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-white">
            Games &amp; Summaries
          </h1>
          <p className="text-sm text-[#A6A6B2]">
            Every completed bot and friend match is saved locally so you can re-open its interactive Match Summary anytime.
          </p>
        </header>

        {savedGames.length === 0 ? (
          <div className="rounded-[24px] bg-[#222222] p-8 text-center space-y-4">
            <div className="mx-auto flex size-14 items-center justify-center rounded-[18px] bg-[#6741FF]/20 text-[#C5C8FF]">
              <ChartLineUp weight="bold" className="size-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-white">
                No completed games yet
              </h2>
              <p className="text-xs sm:text-sm text-[#A6A6B2] max-w-sm mx-auto">
                Finish a match against a bot or a friend and your full accuracy graph, move badges, and medals will show up here.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <Link
                href="/bots"
                className="btn-tactile-primary inline-flex items-center justify-center h-11 px-5 rounded-[14px] text-sm font-extrabold"
              >
                Challenge a Bot
              </Link>
              <Link
                href="/friends"
                className="btn-tactile-secondary inline-flex items-center justify-center h-11 px-5 rounded-[14px] text-sm font-bold"
              >
                Play a Friend
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-[24px] bg-[#222222] overflow-hidden divide-y divide-white/[0.06]">
            {savedGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  soundEngine.play("click");
                  setSelected(g);
                }}
                className="focus-ring w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-white/[0.04] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white/[0.07] text-[#C5C8FF]">
                    {g.mode === "bot" ? (
                      <Robot weight="fill" className="size-5" />
                    ) : (
                      <UsersThree weight="fill" className="size-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base font-bold text-white truncate">
                        vs. {g.opponentName}
                        {g.opponentElo ? ` (${g.opponentElo})` : ""}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                          g.result === "win"
                            ? "bg-[#17D674]/20 text-[#17D674]"
                            : g.result === "loss"
                              ? "bg-[#D94424]/20 text-[#F27652]"
                              : "bg-white/10 text-white/75"
                        }`}
                      >
                        {g.result}
                      </span>
                    </div>
                    <div className="text-xs text-[#A6A6B2] truncate mt-0.5">
                      {g.openingName} · {g.termination} · {g.timeControlLabel}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-extrabold tabular-nums text-white">
                    {g.playerAccuracy}%
                  </div>
                  <div className="inline-flex items-center gap-1 font-mono text-[11px] text-[#A6A6B2]">
                    <Crown weight="fill" className="size-3 text-[#F5C04C]" />
                    {g.estimatedElo}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function GamesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[#111111] flex items-center justify-center text-white/60 text-sm">
          Loading games…
        </div>
      }
    >
      <GamesInner />
    </React.Suspense>
  );
}
