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
  UsersThree,
} from "@phosphor-icons/react";
import { AppShell } from "@/components/shell/AppShell";
import { TIME_PRESETS } from "@/lib/tokens";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import { cn } from "@/lib/cn";

export default function FriendsPage() {
  const router = useRouter();
  const displayName = useDesignStore((s) => s.displayName);
  const setDisplayName = useDesignStore((s) => s.setDisplayName);

  const [nameInput, setNameInput] = React.useState(displayName);
  const [selectedTc, setSelectedTc] = React.useState("3+2");
  const [side, setSide] = React.useState<"white" | "random" | "black">("random");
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
      const res = await fetch("/api/rooms", {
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

      // Persist anonymous seatToken so refreshes reconnect seamlessly without login
      try {
        localStorage.setItem(
          `tempo-room-token-${data.room.code}`,
          data.seatToken
        );
      } catch {
        // ignore storage quota errors
      }

      router.push(`/play/${data.room.code}`);
    } catch {
      setError("Network error creating match room");
      setCreating(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length < 4) {
      setError("Enter a valid 6-character match code");
      return;
    }
    soundEngine.play("click");
    const cleanName = nameInput.trim() || "Friend";
    setDisplayName(cleanName);
    router.push(`/play/${cleaned}`);
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[820px] px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        <header className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#6741FF]/20 px-3 py-1 text-xs font-bold text-[#C5C8FF]">
            <UsersThree weight="fill" className="size-3.5" />
            Zero Login · Share Link or Code
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-white pt-1">
            Play with a Friend
          </h1>
          <p className="text-sm text-[#A6A6B2]">
            Create a private match link with Chess.com time controls. Your friend clicks the link and plays immediately—Match Summary unlocks for both after the game.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Create Private Match Card */}
          <div className="lg:col-span-7 rounded-[26px] bg-[#222222] p-5 sm:p-6 space-y-5">
            {/* Nickname */}
            <div className="space-y-2">
              <label
                htmlFor="friend-nickname"
                className="block text-xs font-bold text-[#A6A6B2] uppercase tracking-wider"
              >
                Your Display Name
              </label>
              <input
                id="friend-nickname"
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Player 1"
                className="focus-ring w-full h-11 rounded-[14px] bg-[#161618] border border-white/10 px-3.5 text-sm font-semibold text-white placeholder:text-white/35"
              />
            </div>

            {/* Chess.com Time Control Grid */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#A6A6B2] uppercase tracking-wider">
                  Time Control
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play("click");
                    setTimeOdds((v) => !v);
                  }}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer transition-colors",
                    timeOdds
                      ? "bg-[#6741FF] text-white"
                      : "bg-[#2E2E33] text-[#C5C5D2] hover:text-white"
                  )}
                >
                  <SlidersHorizontal weight="bold" className="size-3" />
                  Time Odds
                </button>
              </div>

              {!timeOdds ? (
                <div className="grid grid-cols-4 gap-2">
                  {TIME_PRESETS.map((t) => {
                    const active = selectedTc === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEngine.play("click");
                          setSelectedTc(t.id);
                        }}
                        className={cn(
                          "focus-ring flex flex-col items-center justify-center rounded-[14px] py-2.5 border cursor-pointer transition-colors",
                          active
                            ? "bg-[#6741FF]/22 border-[#6741FF] text-white"
                            : "bg-[#2B2B30] border-transparent text-[#C5C5D2] hover:border-white/15"
                        )}
                      >
                        <span className="font-mono text-xs font-extrabold tabular-nums">
                          {t.label}
                        </span>
                        <span className="text-[10px] text-[#8E8E9A] mt-0.5">
                          {t.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[18px] bg-[#18181B] border border-white/10 p-4 space-y-3">
                  <p className="text-xs text-[#A6A6B2]">
                    Give a beginner friend extra time for a balanced, thrilling match.
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#A6A6B2]">
                        White (min)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={whiteMins}
                        onChange={(e) =>
                          setWhiteMins(Math.max(1, Number(e.target.value)))
                        }
                        className="focus-ring w-full h-10 rounded-[10px] bg-[#26262B] px-3 font-mono text-sm font-bold text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#A6A6B2]">
                        Black (min)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={blackMins}
                        onChange={(e) =>
                          setBlackMins(Math.max(1, Number(e.target.value)))
                        }
                        className="focus-ring w-full h-10 rounded-[10px] bg-[#26262B] px-3 font-mono text-sm font-bold text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#A6A6B2]">
                        Increment (s)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={incSec}
                        onChange={(e) =>
                          setIncSec(Math.max(0, Number(e.target.value)))
                        }
                        className="focus-ring w-full h-10 rounded-[10px] bg-[#26262B] px-3 font-mono text-sm font-bold text-white"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Side Choice */}
            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#A6A6B2] uppercase tracking-wider">
                Your Side
              </span>
              <div className="grid grid-cols-3 gap-2">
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
                    onClick={() => {
                      soundEngine.play("click");
                      setSide(val);
                    }}
                    className={cn(
                      "focus-ring h-10 rounded-[12px] text-xs font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors",
                      side === val
                        ? "bg-white text-[#141418] border-white"
                        : "bg-[#2B2B30] text-[#C5C5D2] border-transparent hover:border-white/15"
                    )}
                  >
                    {val === "random" && <Shuffle weight="bold" className="size-3.5" />}
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-[#F27652]">{error}</p>
            )}

            <button
              type="button"
              disabled={creating}
              onClick={handleCreate}
              className="btn-tactile-primary focus-ring w-full h-[54px] rounded-[16px] text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LinkSimple weight="bold" className="size-5" />
              <span>{creating ? "Creating room…" : "Create Match Link"}</span>
            </button>
          </div>

          {/* Join by 6-Character Code Card */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleJoinSubmit}
              className="rounded-[26px] bg-[#222222] p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold text-white">
                  Have a match code?
                </h2>
                <p className="text-xs text-[#A6A6B2]">
                  Paste the 6-character code your friend shared (e.g. K7M-2P9).
                </p>
              </div>

              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="K7M-2P9"
                maxLength={7}
                className="focus-ring w-full h-12 rounded-[14px] bg-[#161618] border border-white/10 px-4 text-center font-mono text-lg font-extrabold tracking-[0.2em] uppercase text-white placeholder:text-white/25"
              />

              <button
                type="submit"
                className="btn-tactile-secondary focus-ring w-full h-12 rounded-[14px] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Join Match</span>
                <ArrowRight weight="bold" className="size-4" />
              </button>
            </form>

            <div className="rounded-[22px] bg-[#1B1B1E] border border-white/[0.06] p-4 space-y-2.5 text-xs text-[#A6A6B2]">
              <div className="flex items-center gap-2 font-bold text-white">
                <Lightning weight="fill" className="size-4 text-[#17D674]" />
                Fair Play &amp; Instant Review
              </div>
              <p className="leading-relaxed">
                Live engine bars stay hidden during friend matches. The moment checkmate, resignation, or timeout happens, both players automatically unlock the full Match Summary.
              </p>
              <div className="flex items-center gap-2 text-[11px] text-[#8E8E9A] pt-1">
                <Clock weight="bold" className="size-3.5" />
                Clocks start after both sides make move 1 · Includes +15s gift time &amp; 1-click rematch
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
