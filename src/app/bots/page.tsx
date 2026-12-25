"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BotAvatar } from "@/components/chess/BotAvatar";
import { ModePicker } from "@/components/shell/PlayModal";
import { BOT_ROSTER, TIME_PRESETS } from "@/lib/tokens";
import { useDesignStore } from "@/store/useDesignStore";
import { playUrl, type Mode } from "@/lib/game";
import { Crown, Play } from "@phosphor-icons/react";
export default function Bots() {
  const s = useDesignStore(),
    router = useRouter();
  const recommended =
    BOT_ROSTER.find((b) => !s.botCrowns[b.id]) ?? BOT_ROSTER[0];
  const [bot, select] = useState(recommended),
    [mode, setMode] = useState<Mode>("focus"),
    [side, setSide] = useState("w"),
    [tc, setTc] = useState("untimed"),
    [tier, filter] = useState("All");
  return (
    <div className="wrap">
      <h1>Choose your opponent</h1>
      <p className="muted">
        Earn gold in Focus or silver with coaching. Ratings indicate difficulty.
      </p>
      <div className="bot-layout">
        <div>
          <div className="filters" role="group" aria-label="Bot difficulty">
            {["All", ...new Set(BOT_ROSTER.map((b) => b.tier))].map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={tier === t}
                onClick={() => {
                  filter(t);
                  if (t !== "All" && bot.tier !== t) {
                    const next = BOT_ROSTER.find((b) => b.tier === t);
                    if (next) select(next);
                  }
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="opponents">
            {BOT_ROSTER.filter((b) => tier === "All" || b.tier === tier).map(
              (b) => (
                <button
                  type="button"
                  key={b.id}
                  aria-pressed={bot.id === b.id}
                  onClick={() => select(b)}
                >
                  <BotAvatar
                    bg={b.avatarBg}
                    eyeColor={b.avatarEye}
                    eyeStyle={b.eyeStyle}
                  />
                  <span>
                    <strong>{b.name}</strong>
                    <small>{b === recommended ? "Recommended" : b.tier}</small>
                  </span>
                  {s.botCrowns[b.id] && (
                    <span
                      title={
                        s.botCrowns[b.id] === "gold"
                          ? "Defeated in Focus mode"
                          : "Defeated in Coach mode"
                      }
                      aria-label={
                        s.botCrowns[b.id] === "gold"
                          ? "Gold crown: defeated in Focus mode"
                          : "Silver crown: defeated in Coach mode"
                      }
                    >
                      <Crown
                        weight="fill"
                        color={
                          s.botCrowns[b.id] === "gold" ? "gold" : "silver"
                        }
                        aria-hidden="true"
                      />
                    </span>
                  )}
                  <b>{b.elo}</b>
                </button>
              ),
            )}
          </div>
        </div>
        <section className="panel setup">
          <BotAvatar
            size="lg"
            bg={bot.avatarBg}
            eyeColor={bot.avatarEye}
            eyeStyle={bot.eyeStyle}
          />
          <h2>
            {bot.name} · {bot.elo}
          </h2>
          <p>{bot.bio}</p>
          <h3>Playing mode</h3>
          <ModePicker value={mode} change={setMode} />
          <h3>Play as</h3>
          <div className="segments" role="group" aria-label="Play as">
            {["w", "random", "b"].map((v, i) => (
              <button
                type="button"
                key={v}
                aria-pressed={side === v}
                onClick={() => setSide(v)}
              >
                {["White", "Random", "Black"][i]}
              </button>
            ))}
          </div>
          <h3>Time control</h3>
          <div className="time-grid" role="group" aria-label="Time control">
            {TIME_PRESETS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tc === t.id}
                onClick={() => setTc(t.id)}
              >
                <strong>{t.label}</strong>
                <small>{t.category}</small>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="primary w-full mt-5"
            onClick={() =>
              router.push(
                playUrl(
                  bot.id,
                  tc,
                  mode,
                  side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side,
                ),
              )
            }
          >
            <Play weight="fill" />
            Play {bot.name}
          </button>
        </section>
      </div>
    </div>
  );
}
