"use client";
import Link from "next/link";
import {
  Fire,
  CaretRight,
  ArrowRight,
  UsersThree,
  ChartLineUp,
  CheckCircle,
} from "@phosphor-icons/react";
import { Tactic, Progress } from "@/components/play/Tactic";
import { useDesignStore } from "@/store/useDesignStore";
import { BOT_ROSTER } from "@/lib/tokens";
import { TACTICAL_PUZZLES } from "@/lib/puzzles";
import { dailyIndex, playUrl, preset } from "@/lib/game";
import { TempoBoard } from "@/components/chess/TempoBoard";
import { BotAvatar } from "@/components/chess/BotAvatar";
export default function Home() {
  const s = useDesignStore(),
    active = s.active,
    last = s.savedGames[0];
  const bot =
    BOT_ROSTER.find((b) => b.id === active?.botId) ??
    BOT_ROSTER.find((b) => !s.botCrowns[b.id]) ??
    BOT_ROSTER[0];
  const solved = s.activity[s.day]?.puzzles.includes(
    TACTICAL_PUZZLES[dailyIndex(s.day)].id,
  );
  const lessonLabel = last?.lesson?.split(" · ")[0] ?? "";
  const lessonMove = lessonLabel.match(/^(\d+)(\. |… )(.+)$/);
  const retryPly = lessonMove
    ? Number(lessonMove[1]) * 2 - (lessonMove[2] === ". " ? 1 : 0)
    : null;
  const hasMistake =
    !!last?.lesson &&
    /inaccuracy|mistake|blunder|stronger|miss/i.test(last.lesson);
  return (
    <div className="wrap home">
      <div className="headline">
        {active && (
          <div className="mobile-resume">
            <BotAvatar
              size="sm"
              bg={bot.avatarBg}
              eyeColor={bot.avatarEye}
              eyeStyle={bot.eyeStyle}
            />
            <div>
              <h1>{bot.name}</h1>
              <small>
                {preset(active.tc).label} ·{" "}
                {active.fen.split(" ")[1] === active.player
                  ? "Your turn"
                  : "Bot to move"}
              </small>
            </div>
            <Link href="/play?resume=1" className="primary">
              Resume
              <ArrowRight />
            </Link>
          </div>
        )}
        <h1 className={active ? "desktop-title" : ""}>
          {active ? "Your game" : "Daily puzzle"}
          {!active && solved && <CheckCircle weight="fill" color="#17D674" />}
        </h1>
        <span className="streak">
          <Fire weight="fill" />
          {s.streakDays ? s.streakDays + " day streak" : "Start a streak"}
        </span>
      </div>
      {active ? (
        <div className="tactic-stage">
          <Link
            href="/play?resume=1"
            className="board-frame"
            aria-label="Resume game"
          >
            <TempoBoard
              interactive={false}
              orientation={active.player}
              fen={active.fen}
            />
          </Link>
          <aside className="lesson">
            <section className="lesson-main resume-details">
              <BotAvatar
                size="lg"
                bg={bot.avatarBg}
                eyeColor={bot.avatarEye}
                eyeStyle={bot.eyeStyle}
              />
              <h2>Playing {bot.name}</h2>
              <p>
                {preset(active.tc).label} ·{" "}
                {active.mode === "coach" ? "Coach" : "Focus"} ·{" "}
                {active.fen.split(" ")[1] === active.player
                  ? "Your turn"
                  : bot.name + " to move"}
              </p>
              <Link className="primary w-full" href="/play?resume=1">
                Resume game
                <ArrowRight />
              </Link>
            </section>
            <Progress />
          </aside>
        </div>
      ) : (
        <Tactic key={s.day} home />
      )}
      {last?.lesson && (
        <section className="previous-lesson-card">
          <div>
            <span className="eyebrow">YOUR LAST GAME</span>
            <h2>
              {hasMistake
                ? "One move worth another look"
                : "Keep learning from your last game"}
            </h2>
            <p>
              <strong>{lessonLabel}</strong>
              {" · "}
              {last.lesson.split(" · ").slice(1).join(" · ")}
            </p>
          </div>
          <Link
            className="sub"
            href={
              retryPly && hasMistake
                ? `/games?review=${encodeURIComponent(last.id)}&retry=${retryPly}`
                : `/games?review=${encodeURIComponent(last.id)}`
            }
          >
            {retryPly && hasMistake
              ? `Retry ${lessonLabel}`
              : "Open game review"}
            <ArrowRight />
          </Link>
        </section>
      )}
      <div className="shortcuts">
        {last ? (
          <Link href={"/games?review=" + last.id}>
            <ChartLineUp weight="fill" />
            <span>
              Last game
              <small>
                {last.opponentName} · {last.result}
              </small>
            </span>
            <CaretRight weight="bold" />
          </Link>
        ) : (
          <Link href={active ? "/puzzles" : playUrl(bot.id, "untimed")}>
            <BotAvatar
              bg={bot.avatarBg}
              eyeColor={bot.avatarEye}
              eyeStyle={bot.eyeStyle}
            />
            <span>
              {active ? "Try a puzzle" : "Play " + bot.name}
              <small>
                {active ? "Tactics training" : bot.tier + " · " + bot.elo}
              </small>
            </span>
            <CaretRight weight="bold" />
          </Link>
        )}
        <Link href="/friends">
          <UsersThree weight="fill" />
          <span>
            Play a friend<small>Invite by link or code</small>
          </span>
          <CaretRight weight="bold" />
        </Link>
      </div>
    </div>
  );
}
