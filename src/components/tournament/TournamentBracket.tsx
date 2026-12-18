"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  Crown,
  Eye,
  Play,
  Trophy,
  UsersThree,
} from "@phosphor-icons/react";
import { apiUrl, friendRoomHref } from "@/lib/api";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import {
  NamePromptModal,
  isPlaceholderDisplayName,
  useStoreHydrated,
} from "@/components/play/NamePromptModal";
import type {
  PublicTournamentSnapshot,
  TournamentMatch,
} from "@/lib/tournamentStore";
import styles from "./TournamentBracket.module.css";

function formatCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)}–${code.slice(3)}` : code;
}

function scoreForSide(
  match: TournamentMatch,
  side: "w" | "b",
): string {
  if (match.status === "bye") return side === "w" ? "BYE" : "—";
  if (match.status === "draw_tiebreak") return "½";
  if (match.status === "finished") {
    if (side === "w") return match.winnerId === match.whitePlayerId ? "1" : "0";
    return match.winnerId === match.blackPlayerId ? "1" : "0";
  }
  return "—";
}

export function TournamentBracket({ code: rawCode }: { code: string }) {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const router = useRouter();
  const displayName = useDesignStore((s) => s.displayName);
  const setDisplayName = useDesignStore((s) => s.setDisplayName);
  const hydrated = useStoreHydrated();

  const [tournament, setTournament] =
    React.useState<PublicTournamentSnapshot | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [joining, setJoining] = React.useState(false);
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [nameModalOpen, setNameModalOpen] = React.useState(false);
  const [promptedOnce, setPromptedOnce] = React.useState(false);

  const [myPlayerId, setMyPlayerId] = React.useState<string | null>(null);
  const [myToken, setMyToken] = React.useState<string | null>(null);

  const tokenKey = `cw-tournament-token-${code}`;
  const playerKey = `cw-tournament-player-${code}`;

  React.useEffect(() => {
    try {
      const savedToken = localStorage.getItem(tokenKey);
      const savedPlayer = localStorage.getItem(playerKey);
      if (savedToken) setMyToken(savedToken);
      if (savedPlayer) setMyPlayerId(savedPlayer);
    } catch {
      // ignore restricted storage
    }
  }, [tokenKey, playerKey]);

  const loadTournament = React.useCallback(async () => {
    try {
      const res = await fetch(apiUrl(`/api/tournaments/${code}`), {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Tournament not found. Check the invite link.");
        return;
      }
      const data = (await res.json()) as {
        tournament: PublicTournamentSnapshot;
      };
      setTournament(data.tournament);
      setError(null);
    } catch {
      setError("Could not reach tournament server.");
    }
  }, [code]);

  React.useEffect(() => {
    void loadTournament();
    const id = window.setInterval(() => void loadTournament(), 3000);
    return () => window.clearInterval(id);
  }, [loadTournament]);

  const isRegistered = Boolean(
    myPlayerId && tournament?.players.some((p) => p.id === myPlayerId),
  );

  // Auto-open the clean name prompt for first-time players arriving at an open lobby
  React.useEffect(() => {
    if (
      !hydrated ||
      promptedOnce ||
      !tournament ||
      tournament.status !== "lobby" ||
      isRegistered ||
      tournament.players.length >= tournament.size
    ) {
      return;
    }
    if (isPlaceholderDisplayName(displayName)) {
      setPromptedOnce(true);
      setNameModalOpen(true);
    }
  }, [hydrated, promptedOnce, tournament, isRegistered, displayName]);

  const submitJoin = React.useCallback(
    async (chosenName: string) => {
      setJoining(true);
      setJoinError(null);
      try {
        const res = await fetch(apiUrl(`/api/tournaments/${code}`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: chosenName,
            playerToken: myToken ?? undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          playerId?: string;
          playerToken?: string;
          tournament?: PublicTournamentSnapshot;
        };
        if (!res.ok || !data.tournament || !data.playerId || !data.playerToken) {
          setJoinError(data.error ?? "Could not join tournament.");
          return;
        }
        setDisplayName(chosenName);
        setMyPlayerId(data.playerId);
        setMyToken(data.playerToken);
        setTournament(data.tournament);
        try {
          localStorage.setItem(tokenKey, data.playerToken);
          localStorage.setItem(playerKey, data.playerId);
        } catch {
          // ignore
        }
      } catch {
        setJoinError("Network error joining tournament.");
      } finally {
        setJoining(false);
      }
    },
    [code, myToken, setDisplayName, tokenKey, playerKey],
  );

  const handleJoinClick = () => {
    soundEngine.play("click");
    if (isPlaceholderDisplayName(displayName)) {
      setNameModalOpen(true);
      return;
    }
    void submitJoin(displayName.trim());
  };

  const openMyMatch = (roomCode: string) => {
    soundEngine.play("click");
    if (myToken) {
      try {
        localStorage.setItem(`tempo-room-token-${roomCode}`, myToken);
      } catch {
        // ignore
      }
    }
    router.push(friendRoomHref(roomCode));
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      soundEngine.play("click");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  // Find the player's currently active match across rounds (latest round first)
  const myActiveMatch = React.useMemo(() => {
    if (!tournament || !myPlayerId) return null;
    for (let r = tournament.rounds.length - 1; r >= 0; r--) {
      const round = tournament.rounds[r];
      for (const m of round.matches) {
        const isInMatch =
          m.whitePlayerId === myPlayerId || m.blackPlayerId === myPlayerId;
        if (
          isInMatch &&
          m.roomCode &&
          (m.status === "playing" || m.status === "waiting")
        ) {
          return { roundLabel: round.label, match: m };
        }
      }
    }
    return null;
  }, [tournament, myPlayerId]);

  if (error) {
    return (
      <div className="loading">
        <p>{error}</p>
        <Link href="/friends" className="primary">
          Back to ChessWink
        </Link>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="loading">
        <p>Loading tournament bracket…</p>
      </div>
    );
  }

  const slotsLeft = Math.max(0, tournament.size - tournament.players.length);
  const progressPct = Math.min(
    100,
    Math.round((tournament.players.length / tournament.size) * 100),
  );

  return (
    <div className={styles.page}>
      {/* Hero Header */}
      <header className={styles.hero}>
        <div className={styles.heroMeta}>
          <span className={styles.eyebrow}>
            <span className={styles.liveDot} aria-hidden="true" />
            KNOCKOUT TOURNAMENT · {formatCode(tournament.code)}
          </span>
          <h1 className={styles.title}>{tournament.name}</h1>
          <p className={styles.sub}>
            {tournament.size}-Player Knockout · {tournament.timeControlLabel} ·{" "}
            {tournament.status === "lobby"
              ? `${tournament.players.length}/${tournament.size} players joined`
              : tournament.status === "completed"
                ? `Champion: ${tournament.championName ?? "—"}`
                : "Matches in progress"}
          </p>
        </div>

        <div className={styles.heroActions}>
          {tournament.status === "lobby" && !isRegistered && slotsLeft > 0 && (
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={joining}
              onClick={handleJoinClick}
            >
              <UsersThree size={17} weight="bold" />
              {joining ? "Joining…" : "Join tournament"}
            </button>
          )}
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void copyInvite()}
          >
            {copied ? <Check size={15} weight="bold" /> : <Copy size={15} weight="bold" />}
            {copied ? "Link copied" : "Copy invite link"}
          </button>
          <Link href="/" className={styles.secondaryBtn}>
            Home
          </Link>
        </div>
      </header>

      {joinError && (
        <p role="alert" className="form-error m-0">
          {joinError}
        </p>
      )}

      {/* Prominent "Your Match Is Ready" Banner */}
      {myActiveMatch && myActiveMatch.match.roomCode && (
        <div className={styles.yourMatchBanner}>
          <div className={styles.yourMatchText}>
            <strong>
              Your {myActiveMatch.roundLabel} match is ready!
            </strong>
            <span>
              {myActiveMatch.match.whiteName} (White) vs{" "}
              {myActiveMatch.match.blackName} (Black) ·{" "}
              {tournament.timeControlLabel}
            </span>
          </div>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => openMyMatch(myActiveMatch.match.roomCode!)}
          >
            <Play size={16} weight="fill" />
            Play Match
            <ArrowRight size={15} weight="bold" />
          </button>
        </div>
      )}

      {/* Lobby View while waiting for players */}
      {tournament.status === "lobby" && (
        <section className={styles.lobbyCard}>
          <div className={styles.lobbyTop}>
            <div>
              <h2 className="text-base font-bold m-0">
                Waiting for players ({tournament.players.length}/
                {tournament.size})
              </h2>
              <p className="text-xs text-[#9c9ba8] m-0 mt-1">
                {tournament.autoStart
                  ? slotsLeft > 0
                    ? `Bracket auto-allocates and starts as soon as ${slotsLeft} more player${slotsLeft === 1 ? "" : "s"} join.`
                    : "Starting bracket…"
                  : "Waiting for the host to start the bracket."}
              </p>
            </div>
            {isRegistered && (
              <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                You&apos;re in the lobby
              </span>
            )}
          </div>

          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className={styles.slotGrid}>
            {Array.from({ length: tournament.size }).map((_, idx) => {
              const p = tournament.players[idx];
              if (!p) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className={`${styles.slot} ${styles.slotEmpty}`}
                  >
                    <span className={styles.seedBadge}>{idx + 1}</span>
                    <span className="text-xs">Open slot…</span>
                  </div>
                );
              }
              const isMe = p.id === myPlayerId;
              return (
                <div
                  key={p.id}
                  className={`${styles.slot} ${isMe ? styles.slotMine : ""}`}
                >
                  <span className={styles.seedBadge}>#{idx + 1}</span>
                  <span className="text-sm font-semibold truncate">
                    {p.name}
                  </span>
                  {isMe && (
                    <span className="ml-auto text-[10px] font-bold uppercase text-emerald-300">
                      You
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Football Qualification / Knockout Bracket Tree */}
      <section className={styles.bracketWrap} aria-label="Knockout Bracket">
        <div className={styles.bracketGrid}>
          {tournament.rounds.map((round, rIdx) => {
            const hasNext = rIdx < tournament.rounds.length - 1;
            const hasPrev = rIdx > 0;
            return (
              <div key={round.index} className={styles.roundCol}>
                <div className={styles.roundHeader}>{round.label}</div>
                <div className={styles.roundMatches}>
                  {round.matches.map((match, mIdx) => {
                    const isMine = Boolean(
                      myPlayerId &&
                        (match.whitePlayerId === myPlayerId ||
                          match.blackPlayerId === myPlayerId),
                    );
                    const whiteWon =
                      match.status === "finished" &&
                      match.winnerId === match.whitePlayerId;
                    const blackWon =
                      match.status === "finished" &&
                      match.winnerId === match.blackPlayerId;
                    const slotClasses = [
                      styles.matchSlot,
                      hasNext ? styles.hasNext : "",
                      hasNext && mIdx % 2 === 0 ? styles.pairTop : "",
                      hasNext && mIdx % 2 === 1 ? styles.pairBottom : "",
                      hasPrev ? styles.hasPrev : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <div key={match.id} className={slotClasses}>
                        {hasPrev && (
                          <span
                            className={styles.incomingArm}
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`${styles.matchCard} ${
                            isMine &&
                            (match.status === "playing" ||
                              match.status === "waiting")
                              ? styles.matchCardMine
                              : ""
                          }`}
                        >
                          <div className={styles.matchTop}>
                            <span>{match.id}</span>
                            <span
                              className={
                                match.status === "playing"
                                  ? styles.statusLive
                                  : match.status === "draw_tiebreak"
                                    ? styles.statusDraw
                                    : ""
                              }
                            >
                              {match.status === "playing"
                                ? `LIVE · ${match.ply}p`
                                : match.status === "finished"
                                  ? "FT"
                                  : match.status === "bye"
                                    ? "BYE"
                                    : match.status === "draw_tiebreak"
                                      ? "DRAW · TIEBREAK"
                                      : match.status === "waiting"
                                        ? "READY"
                                        : "TBD"}
                            </span>
                          </div>

                          <div
                            className={`${styles.playerRow} ${
                              whiteWon
                                ? styles.playerWinner
                                : blackWon
                                  ? styles.playerLoser
                                  : ""
                            }`}
                          >
                            <span className={styles.playerName}>
                              <span
                                className={`${styles.pieceDot} ${styles.dotWhite}`}
                                aria-hidden="true"
                              />
                              {match.whiteName ?? "TBD"}
                            </span>
                            <span className={styles.scoreBox}>
                              {scoreForSide(match, "w")}
                            </span>
                          </div>

                          <div
                            className={`${styles.playerRow} ${
                              blackWon
                                ? styles.playerWinner
                                : whiteWon
                                  ? styles.playerLoser
                                  : ""
                            }`}
                          >
                            <span className={styles.playerName}>
                              <span
                                className={`${styles.pieceDot} ${styles.dotBlack}`}
                                aria-hidden="true"
                              />
                              {match.blackName ??
                                (match.status === "bye" ? "—" : "TBD")}
                            </span>
                            <span className={styles.scoreBox}>
                              {scoreForSide(match, "b")}
                            </span>
                          </div>

                          {match.roomCode && (
                            <div className={styles.matchFooter}>
                              {isMine &&
                              (match.status === "playing" ||
                                match.status === "waiting") ? (
                                <button
                                  type="button"
                                  className={styles.playLink}
                                  onClick={() => openMyMatch(match.roomCode!)}
                                >
                                  <Play size={11} weight="fill" />
                                  Play Match
                                </button>
                              ) : (
                                <Link
                                  href={`/play/${match.roomCode}`}
                                  prefetch={false}
                                  className={styles.spectateLink}
                                >
                                  <Eye size={12} weight="bold" />
                                  {match.status === "finished"
                                    ? "View board"
                                    : "Spectate"}
                                </Link>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Champion Trophy Column */}
          <div className={styles.championCol}>
            <div className={styles.roundHeader}>Champion</div>
            <div
              className={`${styles.championCard} ${
                tournament.championName ? "" : styles.championCardPending
              }`}
            >
              <div className={styles.trophyCircle}>
                {tournament.championName ? (
                  <Crown size={26} weight="fill" />
                ) : (
                  <Trophy size={24} weight="bold" />
                )}
              </div>
              <div className={styles.championName}>
                {tournament.championName ?? "TBD"}
              </div>
              <div className={styles.championSub}>
                {tournament.championName
                  ? `${tournament.name} Winner`
                  : "Winner of Final"}
              </div>
            </div>
          </div>
        </div>
      </section>

      <NamePromptModal
        open={nameModalOpen}
        eyebrow={`TOURNAMENT · ${formatCode(tournament.code)}`}
        title={`Join ${tournament.name}`}
        subtitle={`${tournament.timeControlLabel} · ${tournament.size}-Player Knockout · Enter your name to take a slot.`}
        submitLabel="Join tournament"
        secondaryLabel="Watch as spectator"
        busy={joining}
        onDismiss={() => setNameModalOpen(false)}
        onSubmit={(chosenName) => {
          setNameModalOpen(false);
          void submitJoin(chosenName);
        }}
      />
    </div>
  );
}
