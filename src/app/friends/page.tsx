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
import {
  NamePromptModal,
  isPlaceholderDisplayName,
} from "@/components/play/NamePromptModal";

export default function FriendsPage() {
  const router = useRouter();
  const displayName = useDesignStore((s) => s.displayName);
  const setDisplayName = useDesignStore((s) => s.setDisplayName);

  const [tab, setTab] = React.useState<"create" | "join">("create");
  const [nameInput, setNameInput] = React.useState(() =>
    isPlaceholderDisplayName(displayName) ? "" : displayName,
  );
  const [namePromptAction, setNamePromptAction] = React.useState<
    { kind: "create" } | { kind: "join"; code: string } | null
  >(null);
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
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [joinError, setJoinError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setNameInput(isPlaceholderDisplayName(displayName) ? "" : displayName);
  }, [displayName]);

  const activePreset =
    TIME_PRESETS.find((t) => t.id === selectedTc) ?? TIME_PRESETS[3];

  const createRoomWithName = async (cleanName: string) => {
    setCreateError(null);
    setCreating(true);
    soundEngine.play("click");

    setDisplayName(cleanName);
    setNameInput(cleanName);

    const safeWhiteMins = Math.max(1, Math.min(60, Math.round(whiteMins || 1)));
    const safeBlackMins = Math.max(1, Math.min(60, Math.round(blackMins || 1)));
    const safeIncSec = Math.max(0, Math.min(30, Math.round(incSec || 0)));
    const whiteBaseSec = timeOdds ? safeWhiteMins * 60 : activePreset.baseSec;
    const blackBaseSec = timeOdds ? safeBlackMins * 60 : activePreset.baseSec;
    const finalInc = timeOdds ? safeIncSec : activePreset.incSec;
    const label = timeOdds
      ? `${safeWhiteMins}v${safeBlackMins} + ${safeIncSec}`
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
        setCreateError(data.error ?? "Could not create room");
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
      setCreateError("Network error creating match room");
      setCreating(false);
    }
  };

  const handleCreate = () => {
    setCreateError(null);
    if (isPlaceholderDisplayName(nameInput)) {
      soundEngine.play("click");
      setNamePromptAction({ kind: "create" });
      return;
    }
    void createRoomWithName(nameInput.trim());
  };

  const extractRoomCode = (raw: string) => {
    const trimmed = raw.trim();
    const urlMatch =
      /\/play\/([A-Z0-9]{6})(?:[/?#]|$)/i.exec(trimmed) ??
      /[?&]code=([A-Z0-9]{6})(?:&|$)/i.exec(trimmed);
    if (urlMatch) return urlMatch[1].toUpperCase();
    return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const cleaned = extractRoomCode(joinCode);
    if (cleaned.length !== 6) {
      setJoinError("Enter a valid 6-character match code");
      return;
    }
    soundEngine.play("click");
    if (isPlaceholderDisplayName(nameInput)) {
      setNamePromptAction({ kind: "join", code: cleaned });
      return;
    }
    const cleanName = nameInput.trim();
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
            setCreateError(null);
            setJoinError(null);
          }}
        >
          Create
        </button>
        <button
          type="button"
          aria-pressed={tab === "join"}
          onClick={() => {
            setTab("join");
            setCreateError(null);
            setJoinError(null);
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
              placeholder="Enter your name"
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
                    setWhiteMins(
                      Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                    )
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
                    setBlackMins(
                      Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                    )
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
                    setIncSec(
                      Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                    )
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

          {createError && (
            <p role="alert" className="form-error mt-3">
              {createError}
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
              Enter the 6-character code or paste an invite link from your
              friend (e.g. K7M-2P9).
            </p>
            <label className="field mb-3 mobile-only-join-name">
              Your display name
              <input
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter your name"
              />
            </label>
            <label className="field">
              Match code
              <input
                type="text"
                className="code-input"
                value={joinCode}
                onChange={(e) => {
                  const val = e.target.value;
                  setJoinError(null);
                  setJoinCode(
                    val.includes("/") || val.includes("?")
                      ? extractRoomCode(val)
                      : val.toUpperCase().slice(0, 7),
                  );
                }}
                placeholder="K7M-2P9"
                maxLength={120}
              />
            </label>
            {joinError && (
              <p role="alert" className="form-error mt-3">
                {joinError}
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

      <NamePromptModal
        open={namePromptAction !== null}
        eyebrow={
          namePromptAction?.kind === "join"
            ? `JOIN MATCH · ${namePromptAction.code.slice(0, 3)}–${namePromptAction.code.slice(3)}`
            : "NEW FRIEND MATCH"
        }
        title={
          namePromptAction?.kind === "join"
            ? "Enter your name to join"
            : "What should your friend see?"
        }
        subtitle={
          namePromptAction?.kind === "join"
            ? "Shown to your opponent on the board and in game review."
            : "Your name appears on the match invite and scoreboard."
        }
        submitLabel={
          namePromptAction?.kind === "join" ? "Join match" : "Create match link"
        }
        secondaryLabel="Cancel"
        busy={creating}
        onDismiss={() => setNamePromptAction(null)}
        onSubmit={(chosenName) => {
          const action = namePromptAction;
          setNamePromptAction(null);
          setDisplayName(chosenName);
          setNameInput(chosenName);
          if (action?.kind === "join") {
            router.push(friendRoomHref(action.code));
          } else if (action?.kind === "create") {
            void createRoomWithName(chosenName);
          }
        }}
      />
    </div>
  );
}
