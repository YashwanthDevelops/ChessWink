"use client";
import { useState, useEffect } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { BOARD_THEMES } from "@/lib/tokens";
import { defaults, useDesignStore } from "@/store/useDesignStore";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { ChessPiece } from "@/components/chess/ChessPiece";
import { Check, ArrowClockwise, Play } from "@phosphor-icons/react";
import { soundEngine } from "@/lib/sound";
import { useEngineStatus } from "@/engine/engineStatus";
const options = [
  ["soundEnabled", "Sound"],
  ["moveSounds", "Move sounds"],
  ["captureSounds", "Capture sounds"],
  ["hapticsEnabled", "Haptics"],
  ["showLegalDots", "Legal moves"],
  ["showThreats", "Hanging piece threats"],
  ["coordinates", "Coordinates"],
  ["highlights", "Last move"],
  ["zen", "Zen mode"],
  ["botSpeech", "Bot messages in Focus"],
  ["celebrations", "Replay celebrations"],
] as const;
const preview = [
  "4k3/8/2n1bp2/8/3p4/2N1BP2/8/4K3 w - - 0 1",
  "4k3/8/2n1bp2/3N4/3p4/4BP2/8/4K3 b - - 1 1",
  "4k3/8/2n1bp2/3N4/8/4pP2/8/4K3 w - - 0 2",
];
export function Settings({
  close,
  onReplayTour,
}: {
  close: () => void;
  onReplayTour?: () => void;
}) {
  const s = useDesignStore(),
    [step, setStep] = useState(0),
    [name, setName] = useState(s.displayName);
  const engines = useEngineStatus();
  useEffect(() => {
    if (step === 0) return;
    const t = setTimeout(() => {
      if (step === 1) soundEngine.play("capture");
      setStep(step === 1 ? 2 : 0);
    }, 800);
    return () => clearTimeout(t);
  }, [step]);
  return (
    <Sheet title="Board settings" close={close}>
      <div className="settings-preview">
        <div>
          <TempoBoard
            interactive={false}
            fen={preview[step]}
            lastMove={
              step === 1
                ? { from: "c3", to: "d5" }
                : step === 2
                  ? { from: "d4", to: "e3" }
                  : null
            }
          />
        </div>
        <section>
          <strong>
            {BOARD_THEMES.find((t) => t.id === s.boardTheme)?.name}
          </strong>
          <p>{s.pieceSet} pieces</p>
          <button
            type="button"
            className="sub"
            disabled={!!step}
            onClick={() => {
              soundEngine.play("move");
              setStep(1);
            }}
          >
            <Play weight="fill" /> Preview
          </button>
        </section>
      </div>
      <h3>Board</h3>
      <div className="pick" role="group" aria-label="Board theme">
        {[...BOARD_THEMES]
          .sort((a, b) => Number(b.id === "sage") - Number(a.id === "sage"))
          .map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => s.configure({ boardTheme: t.id })}
              aria-pressed={t.id === s.boardTheme}
            >
              <i
                style={{
                  background:
                    "conic-gradient(" +
                    t.lightSwatch +
                    " 25%," +
                    t.darkSwatch +
                    " 25% 50%," +
                    t.lightSwatch +
                    " 50% 75%," +
                    t.darkSwatch +
                    " 75%)",
                }}
              />
              {t.shortName}
            </button>
          ))}
      </div>
      <h3>Pieces</h3>
      <div className="pick" role="group" aria-label="Piece style">
        {(["Modern", "Classic", "Bold", "Minimal"] as const).map((style) => (
          <button
            type="button"
            key={style}
            aria-pressed={s.pieceSet === style}
            onClick={() => s.configure({ pieceSet: style })}
          >
            <ChessPiece piece="wN" variant={style} className="size-9" />
            {style}
          </button>
        ))}
      </div>
      <h3>Animation speed</h3>
      <div className="segments" role="group" aria-label="Animation speed">
        {(["Standard", "Fast", "Reduced"] as const).map((speed) => (
          <button
            type="button"
            key={speed}
            onClick={() => s.configure({ speed })}
            aria-pressed={speed === s.speed}
          >
            {speed}
          </button>
        ))}
      </div>
      <div className="switches">
        {options.map(([key, label]) => (
          <button
            type="button"
            key={key}
            role="switch"
            aria-checked={s[key]}
            disabled={
              !s.soundEnabled &&
              (key === "moveSounds" ||
                key === "captureSounds" ||
                key === "hapticsEnabled")
            }
            onClick={() => s.configure({ [key]: !s[key] })}
          >
            {label}
            <span aria-hidden="true">
              <i />
            </span>
          </button>
        ))}
      </div>
      <p className="muted">
        Zen mode hides names, ratings and avatars during play. Bot messages are
        off in Focus by default. Hanging piece threats highlight undefended
        pieces in Coach mode.
      </p>
      <section className="engine-settings" aria-labelledby="engine-settings-title">
        <h3 id="engine-settings-title">Analysis engines</h3>
        <p className="muted">
          Engine details stay here so the board and coaching remain focused.
        </p>
        <div>
          <span>Stockfish 19</span>
          <strong data-state={engines.stockfish}>
            {engines.stockfish === "ready"
              ? "Ready"
              : engines.stockfish === "loading"
                ? "Loading…"
                : engines.stockfish === "error"
                  ? "Unavailable"
                  : "Loads when needed"}
          </strong>
        </div>
        <div>
          <span>Maia 3</span>
          <strong data-state={engines.maia}>
            {engines.maia === "ready"
              ? "Ready"
              : engines.maia === "loading"
                ? `Loading · ${Math.round(engines.maiaProgress)}%`
                : engines.maia === "error"
                  ? "Unavailable"
                  : "Loads when needed"}
          </strong>
        </div>
      </section>
      <form
        className="name-row"
        onSubmit={(e) => {
          e.preventDefault();
          s.setDisplayName(name);
          close();
        }}
      >
        <label>
          Display name
          <input
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button className="primary">
          <Check />
          Save
        </button>
      </form>
      <div className="flex flex-wrap gap-2 justify-between">
        <button
          type="button"
          className="quiet"
          onClick={() => s.configure(defaults)}
        >
          <ArrowClockwise />
          Reset board preferences
        </button>
        {onReplayTour && (
          <button type="button" className="quiet" onClick={onReplayTour}>
            Quick tour
          </button>
        )}
      </div>
    </Sheet>
  );
}
