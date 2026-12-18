"use client";
import { useState } from "react";
import { ArrowRight, ChartLineUp, Robot, Sparkle } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";

const STEPS = [
  {
    icon: Sparkle,
    title: "Play in Focus or Coach Mode",
    body: "Switch seamlessly anytime. Focus Mode keeps the board clean and distraction-free; Coach Mode unlocks live Stockfish 19 analysis, move badges, and hanging-piece alerts.",
  },
  {
    icon: Robot,
    title: "Human-Like Maia 3 Bots & Instant Friend Links",
    body: "Battle 9 talking bots from 250 to 2250 ELO powered by Maia 3 & Stockfish 19, or create a 6-character Friend Match link with zero login required.",
  },
  {
    icon: ChartLineUp,
    title: "Free Game Review, Puzzles & Endgame Drills",
    body: "After every game, walk through Move 1 to Checkmate, inspect Stockfish's best lines, retry your mistakes, climb your puzzle rating, and master endgames.",
  },
] as const;

export function OnboardingTour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <Sheet title="Welcome to ChessWink" close={onDone}>
      <div className="setup" style={{ gap: 16 }}>
        <div
          className="flex items-center justify-center rounded-2xl mx-auto"
          style={{
            width: 56,
            height: 56,
            background: "rgba(103, 65, 255, 0.2)",
            color: "#c5baff",
          }}
        >
          <Icon size={28} weight="fill" />
        </div>
        <div style={{ textAlign: "center" }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>
            {current.title}
          </h2>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            {current.body}
          </p>
        </div>
        <div className="flex justify-center gap-2" aria-live="polite">
          <span className="sr-only">
            Step {step + 1} of {STEPS.length}
          </span>
          {STEPS.map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{
                width: i === step ? 22 : 7,
                height: 7,
                borderRadius: 99,
                background: i === step ? "var(--accent-primary)" : "#383842",
                transition: "width 0.2s",
              }}
            />
          ))}
        </div>
        <div className="flex gap-2 mt-2">
          <button type="button" className="quiet flex-1" onClick={onDone}>
            Skip
          </button>
          <button
            type="button"
            className="primary flex-1"
            onClick={() => (isLast ? onDone() : setStep((s) => s + 1))}
          >
            {isLast ? "Start playing" : "Next"}
            <ArrowRight />
          </button>
        </div>
      </div>
    </Sheet>
  );
}
