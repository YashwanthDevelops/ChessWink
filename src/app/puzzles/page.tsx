"use client";

import * as React from "react";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  Fire,
  Lightbulb,
  Sparkle,
} from "@phosphor-icons/react";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { TACTICAL_PUZZLES } from "@/lib/puzzles";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";

export default function PuzzlesPage() {
  const showLegalDots = useDesignStore((s) => s.showLegalDots);
  const incrementPuzzlesSolved = useDesignStore((s) => s.incrementPuzzlesSolved);

  const [idx, setIdx] = React.useState(0);
  const puzzle = TACTICAL_PUZZLES[idx];

  const [chess, setChess] = React.useState(() => new Chess(puzzle.fen));
  const [step, setStep] = React.useState(0);
  const [status, setStatus] = React.useState<"playing" | "wrong" | "solved">("playing");
  const [lastMove, setLastMove] = React.useState<{ from: Square; to: Square } | null>(null);
  const [showHint, setShowHint] = React.useState(false);
  const [streak, setStreak] = React.useState(0);
  const [fxKey, setFxKey] = React.useState(0);

  const loadPuzzle = (nextIdx: number) => {
    const p = TACTICAL_PUZZLES[nextIdx % TACTICAL_PUZZLES.length];
    setIdx(nextIdx % TACTICAL_PUZZLES.length);
    setChess(new Chess(p.fen));
    setStep(0);
    setStatus("playing");
    setLastMove(null);
    setShowHint(false);
  };

  const handleMove = (from: Square, to: Square, promotion?: "q" | "r" | "b" | "n") => {
    if (status === "solved") return;
    const expected = puzzle.solution[step];
    if (!expected) return;

    const clone = new Chess(chess.fen());
    const mv = clone.move({ from, to, promotion: promotion ?? "q" });
    if (!mv) return;

    if (from === expected.from && to === expected.to) {
      setChess(clone);
      setLastMove({ from, to });
      setShowHint(false);
      setFxKey((k) => k + 1);

      const nextStep = step + 1;
      if (nextStep >= puzzle.solution.length) {
        soundEngine.play("brilliant");
        setStatus("solved");
        setStreak((s) => s + 1);
        incrementPuzzlesSolved();
      } else {
        soundEngine.play("best");
        setStatus("playing");
        // Auto-play opponent's forced reply
        const reply = puzzle.solution[nextStep];
        window.setTimeout(() => {
          const afterReply = new Chess(clone.fen());
          const rep = afterReply.move({
            from: reply.from,
            to: reply.to,
            promotion: reply.promotion ?? "q",
          });
          if (rep) {
            setChess(afterReply);
            setLastMove({ from: rep.from, to: rep.to });
            setStep(nextStep + 1);
            soundEngine.play("move");
          }
        }, 420);
      }
    } else {
      soundEngine.play("blunder");
      setStatus("wrong");
      setStreak(0);
      setFxKey((k) => k + 1);
      window.setTimeout(() => setStatus("playing"), 900);
    }
  };

  const expectedNow = puzzle.solution[step];

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col"
      style={{ backgroundColor: "var(--arena-coach-canvas)" }}
    >
      {/* Top Minimal Header */}
      <header className="w-full max-w-[1040px] mx-auto flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Back to home"
            className="focus-ring flex size-10 items-center justify-center rounded-full bg-white/[0.07] text-white hover:bg-white/15"
          >
            <ArrowLeft weight="bold" className="size-5" />
          </Link>
          <div>
            <div className="text-sm font-extrabold text-white">{puzzle.title}</div>
            <div className="text-xs text-white/60 font-mono">
              {puzzle.theme} · {puzzle.rating} ELO
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#17D674]/15 px-3 py-1 font-mono text-xs font-extrabold text-[#17D674]">
          <Fire weight="fill" className="size-4" />
          <span>{streak}</span>
        </div>
      </header>

      {/* Responsive Board + Coach Bubble Stage */}
      <div className="flex-1 w-full max-w-[1040px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-center lg:gap-8 lg:px-6 pb-6">
        <div className="w-full lg:w-[min(70vh,560px)] shrink-0">
          <TempoBoard
            fen={chess.fen()}
            orientation="w"
            interactive={status !== "solved"}
            allowedColor="w"
            showLegalDots={showLegalDots}
            lastMove={lastMove}
            arrows={
              showHint && expectedNow
                ? [{ from: expectedNow.from, to: expectedNow.to, color: "#17D674" }]
                : []
            }
            moveBadge={
              status === "solved" && lastMove
                ? { square: lastMove.to, classification: "brilliant", fxKey }
                : status === "wrong" && lastMove
                  ? { square: lastMove.to, classification: "blunder", fxKey }
                  : null
            }
            onMove={handleMove}
            className="lg:rounded-[14px] lg:shadow-2xl"
          />
        </div>

        {/* Take Take Take Conversational Coach Guidance Zone */}
        <div className="w-full lg:w-[350px] px-4 lg:px-0 pt-5 lg:pt-0 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div
              className="rounded-[22px] p-4 border text-sm text-white leading-relaxed"
              style={{
                backgroundColor: "var(--arena-bubble)",
                borderColor:
                  status === "solved"
                    ? "#17D674"
                    : status === "wrong"
                      ? "#D94424"
                      : "var(--arena-bubble-border)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider mb-1.5 text-[#C5C8FF]">
                <Sparkle weight="fill" className="size-3.5" />
                {status === "solved"
                  ? "Brilliant!"
                  : status === "wrong"
                    ? "Try again"
                    : puzzle.theme}
              </div>
              <p>
                {status === "solved"
                  ? puzzle.solvedNote
                  : status === "wrong"
                    ? "Not quite! Look for the most forcing check or capture."
                    : showHint
                      ? puzzle.hintText
                      : puzzle.prompt}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <BotAvatar
              bg="#59D697"
              eyeColor="#112218"
              mood={status === "solved" ? "happy" : status === "wrong" ? "surprised" : "idle"}
              size="md"
            />
            <div className="flex items-center gap-2">
              {status !== "solved" && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setShowHint(true);
                  }}
                  className="btn-tactile-secondary focus-ring h-11 px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb weight="bold" className="size-4" />
                  Hint
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.play("click");
                  loadPuzzle(idx + 1);
                }}
                className="btn-tactile-primary focus-ring h-11 px-5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{status === "solved" ? "Next Puzzle" : "Skip"}</span>
                <ArrowRight weight="bold" className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
