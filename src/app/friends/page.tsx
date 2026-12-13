"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Lightning,
  LinkSimple,
  Shuffle,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { TIME_PRESETS } from "@/lib/tokens";
import { soundEngine } from "@/lib/sound";
import { apiUrl, friendRoomHref } from "@/lib/api";
import { useDesignStore } from "@/store/useDesignStore";

export default function FriendsPage() {
  const router = useRouter();
  const displayName = useDesignStore((s) => s.displayName);
  const setDisplayName = useDesignStore((s) => s.setDisplayName);

  const [tab, setTab] = React.useState<"create" | "join">("create");
  const [nameInput, setNameInput] = React.useState(displayName);
  const [selectedTc, setSelectedTc] = React.useState("3+2");
  const [side, setSide] = React.useState<"white" | "random" | "black">(
    "random",
  );
  const [timeOdds, setTimeOdds] = React.useState(false);
  const [whiteMins, setWhiteMins] = React.useState(10);
  const [blackMins, setBlackMins] = React.useState(3);
  const [incSec, setIncSec] = React.useState(2);

  const [joinCode, setJoinCode] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const activePreset =
    TIME_PRESETS.find((t) => t.id === selectedTc) ?? TIME_PRESETS[3];

  const handleCreate = async () => {
    setError(null);
    setCreating(true);
    soundEngine.play("click");

    const cleanName = nameInput.trim() || "Player 1";
    setDisplayName(cleanName);

    const whiteBaseSec = timeOdds ? whiteMins * 60 : activePreset.baseSec;
    const blackBaseSec = timeOdds ? blackMins * 60 : activePreset.baseSec;
    const finalInc = timeOdds ? incSec : activePreset.incSec;
    const label = timeOdds
      ? `${whiteMins}v${blackMins} + ${incSec}`
      : activePreset.label;

    try {
      const res = await fetch(apiUrl("/api/rooms"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorName: cleanName,
          side,
          whiteBaseSec,
          blackBaseSec,
          incSec: finalInc,
          timeControlLabel: label,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.room?.code) {
        setError(data.error ?? "Could not create room");
        setCreating(false);
        return;
      }

      try {
        localStorage.setItem(
          `tempo-room-token-${data.room.code}`,
          data.seatToken,
        );
      } catch {
        // ignore storage quota errors
      }

      router.push(friendRoomHref(data.room.code));
    } catch {
      setError("Network error creating match room");
      setCreating(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length !== 6) {
      setError("Enter a valid 6-character match code");
      return;
    }
    soundEngine.play("click");
    const cleanName = nameInput.trim() || "Friend";
    setDisplayName(cleanName);
    router.push(friendRoomHref(cleaned));
  };

  return (
    <div className="wrap">
      <h1>Play a friend</h1>
      <p className="muted">
        Send a link or enter a friend’s code. No account needed.
      </p>

      <div className="segments mobile-only-tabs">
        <button
          type="button"
          aria-pressed={tab === "create"}
          onClick={() => {
            setTab("create");
            setError(null);
          }}
        >
          Create
        </button>
        <button
          type="button"
          aria-pressed={tab === "join"}
          onClick={() => {
            setTab("join");
            setError(null);
          }}
        >
          Join
        </button>
      </div>

      <div className="bot-layout">
        {/* Create Private Match Panel */}
        <section
          className={
            "panel setup" + (tab === "join" ? " friends-hide-mobile" : "")
          }
        >
          <label className="field">
            Your display name
            <input
              type="text"
              maxLength={20}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Player 1"
            />
          </label>

          <div className="line mt-5 mb-2.5">
            <h3 className="!m-0">Time control</h3>
            <button
              type="button"
              className="sub !min-h-[34px] !px-3 !text-xs"
              aria-pressed={timeOdds}
              onClick={() => {
                soundEngine.play("click");
                setTimeOdds((v) => !v);
              }}
            >
              <SlidersHorizontal weight="bold" />
              {timeOdds ? "Standard presets" : "Time odds"}
            </button>
          </div>

          {!timeOdds ? (
            <div className="time-grid">
              {TIME_PRESETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={selectedTc === t.id}
                  onClick={() => {
                    soundEngine.play("click");
                    setSelectedTc(t.id);
                  }}
                >
                  <strong>{t.label}</strong>
                  <small>{t.category}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className="odds-grid">
              <label className="field">
                White (min)
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={whiteMins}
                  onChange={(e) =>
                    setWhiteMins(Math.max(1, Number(e.target.value)))
                  }
                />
              </label>
              <label className="field">
                Black (min)
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={blackMins}
                  onChange={(e) =>
                    setBlackMins(Math.max(1, Number(e.target.value)))
                  }
                />
              </label>
              <label className="field">
                Increment (s)
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={incSec}
                  onChange={(e) =>
                    setIncSec(Math.max(0, Number(e.target.value)))
                  }
                />
              </label>
            </div>
          )}

          <h3>Play as</h3>
          <div className="segments">
            {(
              [
                ["white", "White"],
                ["random", "Random"],
                ["black", "Black"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                aria-pressed={side === val}
                onClick={() => {
                  soundEngine.play("click");
                  setSide(val);
                }}
              >
                {val === "random" && <Shuffle weight="bold" />}
                {lbl}
              </button>
            ))}
          </div>

          {error && tab === "create" && (
            <p role="alert" className="form-error mt-3">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={creating}
            onClick={handleCreate}
            className="primary w-full mt-5"
          >
            <LinkSimple weight="bold" />
            {creating ? "Creating room…" : "Create match link"}
          </button>
        </section>

        {/* Join by Code + Info Panel */}
        <div
          className={
            "flex flex-col gap-4" +
            (tab === "create" ? " friends-hide-mobile" : "")
          }
        >
          <form onSubmit={handleJoinSubmit} className="panel">
            <h2>Have a match code?</h2>
            <p className="muted mt-1 mb-4">
              Enter the 6-character code your friend shared (e.g. K7M-2P9).
            </p>
            <label className="field">
              Match code
              <input
                type="text"
                className="code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="K7M-2P9"
                maxLength={7}
              />
            </label>
            {error && tab === "join" && (
              <p role="alert" className="form-error mt-3">
                {error}
              </p>
            )}
            <button type="submit" className="sub w-full mt-4">
              Join match
              <ArrowRight weight="bold" />
            </button>
          </form>

          <div className="info-strip">
            <strong>
              <Lightning weight="fill" color="#17D674" />
              Fair play &amp; instant summary
            </strong>
            <p>
              Live analysis stays hidden during friend games. Both players
              unlock full Stockfish review the moment the game ends.
            </p>
            <span className="inline-flex items-center gap-2 text-xs text-[#9c9ba8]">
              <Clock weight="bold" />
              Premoves · Lag compensation · +15s gift time · 1-click rematch
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
