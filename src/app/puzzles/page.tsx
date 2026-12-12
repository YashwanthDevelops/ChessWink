"use client";
import { useState } from "react";
import { Tactic } from "@/components/play/Tactic";
import { EndgameDrills } from "@/components/play/EndgameDrills";

export default function Puzzles() {
  const [tab, setTab] = useState<"tactics" | "endgames">("tactics");

  return (
    <div className="wrap">
      <div className="line" style={{ flexWrap: "wrap", gap: 12 }}>
        <h1>{tab === "tactics" ? "Puzzle practice" : "Endgame drills"}</h1>
        <div
          className="segments"
          role="tablist"
          aria-label="Training mode"
          style={{ width: "auto" }}
        >
          <button
            type="button"
            aria-pressed={tab === "tactics"}
            onClick={() => setTab("tactics")}
          >
            Tactics &amp; Rush
          </button>
          <button
            type="button"
            aria-pressed={tab === "endgames"}
            onClick={() => setTab("endgames")}
          >
            Endgame drills
          </button>
        </div>
      </div>
      {tab === "tactics" ? <Tactic /> : <EndgameDrills />}
    </div>
  );
}
