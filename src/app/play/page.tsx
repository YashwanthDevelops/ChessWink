"use client";
import {
  Suspense,
  useCallback,
  useState,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  SlidersHorizontal,
  CaretLeft,
  CaretRight,
  Flag,
  Handshake,
  ArrowsClockwise,
  Lightbulb,
  ArrowCounterClockwise,
  Play,
  ChartLineUp,
} from "@phosphor-icons/react";
import { GameFinish, useMateReplay } from "@/components/play/GameFinish";
import {
  NamePromptModal,
  isPlaceholderDisplayName,
  useStoreHydrated,
} from "@/components/play/NamePromptModal";
import { TempoBoard, type BoardArrow } from "@/components/chess/TempoBoard";
import { Sheet } from "@/components/ui/Sheet";
import { Settings } from "@/components/shell/Settings";
import { ModePicker } from "@/components/shell/PlayModal";
import { Player } from "@/components/play/Player";
import {
  SummaryReviewPanel,
  Timeline,
} from "@/components/play/SummaryReviewPanel";
import {
  useDesignStore,
  type Side,
  type ActiveGame,
  type SavedGameRecord,
} from "@/store/useDesignStore";
import { BOT_ROSTER, MOVE_CLASSIFICATIONS } from "@/lib/tokens";
import { computeMaterial, findHangingSquares } from "@/engine/chessEngine";
import { engineJob, useReview } from "@/engine/client";
import { computeHumanThinkMs, preloadMaia } from "@/engine/maiaBridge";
import { detectOpening } from "@/engine/reviewEngine";
import {
  moodForEvent,
  pickBotChatter,
  type ChatterEvent,
} from "@/lib/botChatter";
import type { BotMood } from "@/components/chess/BotAvatar";
import { soundEngine } from "@/lib/sound";
import { afterMove, preset, remaining } from "@/lib/game";

type Choice = { from: Square; to: Square; promotion?: "q" | "r" | "b" | "n" };
function fresh(
  botId: string,
  tc: string,
  player: Side,
  mode: ActiveGame["mode"],
): ActiveGame {
  const time = preset(tc).baseSec * 1000;
  return {
    id: "bot-" + Date.now(),
    botId,
    player,
    mode,
    coached: mode === "coach",
    tc,
    pgn: "",
    fen: new Chess().fen(),
    clocks: [{ w: time, b: time, since: null }],
  };
}
function Lobby() {
  const query = useSearchParams(),
    router = useRouter();
  const [previous] = useState(() => useDesignStore.getState().active);
  const savedId = query.get("finished");
  const saved = useDesignStore((s) =>
    s.savedGames.find((g) => g.id === savedId),
  );
  const [request] = useState(() =>
    fresh(
      BOT_ROSTER.find((b) => b.id === query.get("bot"))?.id ?? BOT_ROSTER[0].id,
      preset(query.get("tc")).id,
      query.get("side") === "b" ? "b" : "w",
      query.get("mode") === "coach" ? "coach" : "focus",
    ),
  );
  const [chosen, setChosen] = useState<ActiveGame | null>(() =>
    query.has("resume") ? previous : previous || savedId ? null : request,
  );
  if (!chosen && savedId)
    return saved ? (
      <SummaryReviewPanel game={saved}>
        <Link className="primary" href="/bots">
          Play again
        </Link>
        <Link className="sub" href="/">
          Home
        </Link>
      </SummaryReviewPanel>
    ) : (
      <div className="loading">
        <Link href="/games">See saved games</Link>
      </div>
    );
  if (!chosen && previous)
    return (
      <Sheet title="Game in progress" close={() => router.push("/")}>
        <p>
          Starting a new game replaces your game against{" "}
          {BOT_ROSTER.find((b) => b.id === previous.botId)?.name}.
        </p>
        <button
          className="primary w-full mt-5"
          onClick={() => setChosen(previous)}
        >
          Continue game
        </button>
        <button className="sub w-full mt-3" onClick={() => setChosen(request)}>
          Start a new game
        </button>
      </Sheet>
    );
  if (!chosen && query.has("resume") && !previous)
    return (
      <div className="loading">
        <Link href="/">No active game. Return home</Link>
      </div>
    );
  return (
    <Game
      key={(chosen ?? request).id}
      initial={chosen ?? request}
      rematch={(g) => {
        setChosen(g);
        window.history.replaceState(null, "", "/play?resume=1");
      }}
    />
  );
}
export default function PlayPage() {
  return (
    <Suspense>
      <Lobby />
    </Suspense>
  );
}

function Game({
  initial,
  rematch,
}: {
  initial: ActiveGame;
  rematch: (game: ActiveGame) => void;
}) {
  const [game, setGame] = useState(initial);
  const { player, mode, tc, botId } = game;
  const bot = BOT_ROSTER.find((b) => b.id === botId) ?? BOT_ROSTER[0],
    control = preset(tc),
    timed = control.baseSec > 0;
  const s = useDesignStore(),
    save = s.saveCompletedGame,
    persist = s.setActive;
  const hydrated = useStoreHydrated();
  const [namePromptDismissed, setNamePromptDismissed] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [ended, end] = useState<SavedGameRecord | null>(null),
    finished = useRef(false);
  const [panel, setPanel] = useState(""),
    [hint, setHint] = useState<BoardArrow | null>(null),
    [premove, setPremove] = useState<{ from: Square; to: Square } | null>(null),
    [flip, setFlip] = useState(false);
  const [look, setLook] = useState<number | null>(null),
    [now, tick] = useState(Date.now),
    [failure, setFailure] = useState(false);
  const usedChatter = useRef<Set<string>>(new Set());
  const maiaPreloaded = useRef(false);
  const [botLine, setBotLine] = useState<string>(() => bot.chatter.opening);
  const [botMood, setBotMood] = useState<BotMood>("idle");

  const chess = useMemo(() => {
    const c = new Chess();
    if (game.pgn) c.loadPgn(game.pgn);
    return c;
  }, [game.pgn]);
  const moves = useMemo(() => chess.history({ verbose: true }), [chess]),
    count = moves.length,
    turn = chess.turn(),
    clock = game.clocks.at(-1)!;
  useEffect(() => {
    // Let the player make the first move before fetching Maia's model.
    if (count > 0 && bot.elo <= 1950 && !maiaPreloaded.current) {
      maiaPreloaded.current = true;
      preloadMaia();
    }
  }, [bot.elo, count]);
  const view = look ?? count,
    last = moves[view - 1];
  const fen = last?.after ?? new Chess().fen();
  const material = useMemo(() => computeMaterial(new Chess(fen)), [fen]);
  const orientation = flip ? (player === "w" ? "b" : "w") : player;
  const { review, failed } = useReview(
    ended || mode !== "coach" ? null : game.pgn,
    player,
  );
  const current = review?.moves[view - 1],
    lesson = review?.moves.slice(0, view).findLast((m) => m.color === player);
  const evalPawns =
    current?.evalAfterPawns ??
    (view > 0
      ? review?.moves[Math.min(view, review.moves.length) - 1]?.evalAfterPawns
      : 0) ??
    0;
  const coach = mode === "coach",
    live = look === null;
  const threatSquares = useMemo(
    () => (coach && s.showThreats ? findHangingSquares(fen, player) : []),
    [coach, s.showThreats, fen, player],
  );
  const close = () => setPanel("");
  useEffect(() => {
    if (!ended) persist(game);
  }, [game, persist, ended]);
  const finish = useCallback(
    (winner: Side | "draw", termination: string, position: ActiveGame) => {
      if (finished.current) return;
      finished.current = true;
      const record: SavedGameRecord = {
        id: position.id,
        mode: "bot",
        createdAt: Date.now(),
        opponentName: bot.name,
        botId: bot.id,
        playerColor: position.player,
        result:
          winner === "draw"
            ? "draw"
            : winner === position.player
              ? "win"
              : "loss",
        termination,
        timeControlLabel: control.label,
        summaryModeUsed: position.coached ? "coach" : "focus",
        pgn: position.pgn,
        fen: position.fen,
      };
      save(record);
      setLook(null);
      setHint(null);
      setPremove(null);
      end(record);
      window.history.replaceState(
        null,
        "",
        "/play?finished=" + encodeURIComponent(record.id),
      );
      setPanel("");
      soundEngine.play(
        record.result === "win"
          ? "victory"
          : record.result === "draw"
            ? "click"
            : "blunder",
      );
    },
    [bot, control.label, save],
  );
  const flag = useCallback(
    (time: number) => {
      if (
        timed &&
        clock.since !== null &&
        remaining(clock, turn, time)[turn] <= 0
      ) {
        finish(
          turn === "w" ? "b" : "w",
          (turn === "w" ? "White" : "Black") + " ran out of time",
          game,
        );
        return true;
      }
      return false;
    },
    [game, clock, timed, turn, finish],
  );
  useEffect(() => {
    if (ended || clock.since === null) return;
    const run = () => {
      const time = Date.now();
      tick(time);
      flag(time);
    };
    run();
    const interval = setInterval(run, 100);
    return () => clearInterval(interval);
  }, [clock, flag, ended]);
  const speak = useCallback(
    (event: ChatterEvent, openingName?: string) => {
      setBotLine(pickBotChatter(bot, event, usedChatter.current, openingName));
      setBotMood(moodForEvent(event));
    },
    [bot],
  );

  const commit = useCallback(
    (choice: Choice) => {
      const time = Date.now();
      if (finished.current || flag(time)) return;
      const c = new Chess();
      if (game.pgn) c.loadPgn(game.pgn);
      const m = c.move(choice),
        next = {
          ...game,
          pgn: c.pgn(),
          fen: c.fen(),
          clocks: [
            ...game.clocks,
            afterMove(clock, turn, count + 1, control.incSec, time),
          ],
        };
      setLook(null);
      setHint(null);
      tick(time);
      setGame(next);
      if (c.isGameOver()) {
        finish(
          c.isCheckmate() ? m.color : "draw",
          c.isCheckmate()
            ? "Checkmate"
            : c.isStalemate()
              ? "Stalemate"
              : c.isThreefoldRepetition()
                ? "Threefold repetition"
                : c.isInsufficientMaterial()
                  ? "Insufficient material"
                  : c.isDrawByFiftyMoves()
                    ? "Fifty-move rule"
                    : "Draw",
          next,
        );
      } else {
        soundEngine.play(
          c.inCheck()
            ? "check"
            : m.captured
              ? "capture"
              : m.isKingsideCastle() || m.isQueensideCastle()
                ? "castle"
                : "move",
        );

        // Trigger expressive Chess.com-style bot dialogue on key events
        const plyAfter = count + 1;
        const isBotMove = m.color !== player;
        const mat = computeMaterial(c);
        const botAdv = mat.whiteAdvantage * (player === "w" ? -1 : 1);
        const pieceCount = c
          .board()
          .flat()
          .filter(
            (cell) => cell && cell.type !== "p" && cell.type !== "k",
          ).length;

        if (c.inCheck()) {
          speak(isBotMove ? "botCheck" : "playerCheck");
        } else if (m.captured) {
          speak(isBotMove ? "botCapture" : "playerCapture");
        } else if (m.isKingsideCastle() || m.isQueensideCastle()) {
          speak("castle");
        } else if (plyAfter === 4 || plyAfter === 6) {
          const opening = detectOpening(c.history());
          speak("opening", opening);
        } else if (isBotMove && pieceCount <= 6 && plyAfter % 6 === 0) {
          speak("endgame");
        } else if (isBotMove && botAdv >= 3 && plyAfter % 4 === 0) {
          speak("botAhead");
        } else if (isBotMove && botAdv <= -3 && plyAfter % 4 === 0) {
          speak("botBehind");
        } else if (isBotMove && plyAfter % 8 === 0) {
          speak("midgame");
        }
      }
    },
    [game, turn, clock, count, control.incSec, finish, flag, player, speak],
  );
  useEffect(() => {
    if (ended || turn === player || failure) return;
    let cancel: (() => void) | undefined;
    const thinkMs = computeHumanThinkMs(game.fen, bot);
    const priorFens = moves.slice(-8).map((mv) => mv.before);
    const timer = setTimeout(() => {
      cancel = engineJob<Choice>(
        { type: "bot", fen: game.fen, bot, priorFens },
        (m) => {
          if (m) commit(m);
          else setFailure(true);
        },
        () => setFailure(true),
      );
    }, thinkMs);
    return () => {
      clearTimeout(timer);
      cancel?.();
    };
  }, [bot, turn, player, game.fen, moves, ended, commit, failure]);
  useEffect(() => {
    if (!premove || ended || !live || turn !== player) return;
    const queued = premove;
    setPremove(null);
    const probe = new Chess(game.fen);
    try {
      const legal = probe.move({
        from: queued.from,
        to: queued.to,
        promotion: "q",
      });
      if (legal) {
        ask(false);
        commit({
          from: queued.from,
          to: queued.to,
          promotion: legal.promotion as Choice["promotion"],
        });
      }
    } catch {
      // Premove no longer legal after bot's reply
    }
  }, [premove, ended, live, turn, player, game.fen, commit]);
  const [asking, ask] = useState(false);
  useEffect(() => {
    if (!asking || ended || !coach || !live || turn !== player) return;
    return engineJob<BoardArrow>(
      { type: "hint", fen: game.fen },
      (move) => {
        ask(false);
        setHint(move);
      },
      () => ask(false),
    );
  }, [game.fen, asking, ended, coach, live, player, turn]);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current && live)
      list.current.scrollTop = list.current.scrollHeight;
  }, [count, live]);
  function seek(i: number) {
    setHint(null);
    setPremove(null);
    ask(false);
    setLook(i === count ? null : i);
  }
  const undoAt = moves.findLastIndex((m) => m.color === player);
  function undo() {
    if (undoAt < 0 || flag(Date.now())) return;
    const c = new Chess();
    for (const m of moves.slice(0, undoAt)) c.move(m.san);
    const clocks = game.clocks.slice(0, undoAt + 1);
    if (undoAt >= 2 && timed)
      clocks[undoAt] = { ...clocks[undoAt], since: Date.now() };
    setGame({ ...game, pgn: c.pgn(), fen: c.fen(), clocks });
    setLook(null);
    setHint(null);
    setPremove(null);
    ask(false);
    setFailure(false);
  }
  function row(color: Side) {
    const isBot = color !== player;
    const score = material.whiteAdvantage * (color === "w" ? 1 : -1);
    return (
      <Player
        side={color}
        bot={isBot ? bot : undefined}
        mood={
          isBot && !ended ? (turn !== player ? "thinking" : botMood) : "idle"
        }
        name={isBot ? bot.name : s.displayName}
        captured={
          color === "w" ? material.whiteCaptured : material.blackCaptured
        }
        advantage={score}
        time={timed ? remaining(clock, turn, now)[color] : undefined}
        active={!ended && turn === color}
        inc={control.incSec}
        pulse={count >= 3 && moves.at(-1)?.color === color ? count : 0}
      />
    );
  }
  const replay = useMateReplay(ended);
  const finishActions = (
    <>
      <button
        className="primary"
        onClick={() => rematch(fresh(botId, tc, player, mode))}
      >
        <Play weight="fill" />
        Rematch
      </button>
      <Link className="sub" href="/">
        Home
      </Link>
    </>
  );
  if (ended && reviewing)
    return (
      <SummaryReviewPanel game={ended}>{finishActions}</SummaryReviewPanel>
    );
  const status = live
    ? turn === player
      ? "Your move"
      : s.zen
        ? "Thinking…"
        : bot.name + " is thinking…"
    : "Reviewing move " + view;
  const note = lesson
    ? lesson.coachNote
    : count
      ? `Analyzing ${moves[view - 1]?.san ?? moves.at(-1)?.san}…`
      : "Play a move to get feedback.";
  return (
    <div className="match">
      <header className="match-head">
        <Link href="/" className="icon" aria-label="Back to home">
          <ArrowLeft />
        </Link>
        {ended ? (
          <strong>{control.label}</strong>
        ) : (
          <ModePicker
            value={mode}
            change={(v) => {
              setHint(null);
              ask(false);
              setGame({
                ...game,
                mode: v,
                coached: game.coached || v === "coach",
              });
            }}
          />
        )}
        <button
          className="icon"
          aria-label="Board settings"
          onClick={() => setPanel("settings")}
        >
          <SlidersHorizontal />
        </button>
      </header>
      <main className="match-body">
        <div className="game-board">
          {row(orientation === "w" ? "b" : "w")}
          <div
            className="board-frame relative"
            onPointerDownCapture={() => {
              if (!live) seek(count);
            }}
          >
            {coach && !ended && (
              <div className="evaluation">
                <i
                  style={{
                    width: 50 + 48 * Math.tanh(evalPawns / 5) + "%",
                  }}
                />
              </div>
            )}
            <TempoBoard
              fen={replay.before ?? fen}
              orientation={orientation}
              interactive={!ended && live && turn === player}
              allowPremove={live && !ended && turn !== player}
              premove={premove}
              onPremove={setPremove}
              threatSquares={ended ? [] : threatSquares}
              allowedColor={player}
              showLegalDots={s.showLegalDots}
              lastMove={replay.before ? null : last}
              arrows={hint ? [hint] : []}
              hintSquares={hint}
              moveBadge={
                coach && !ended && current
                  ? {
                      classification: current.classification,
                      square: current.to,
                      fxKey: view,
                    }
                  : null
              }
              onMove={(from, to, promotion) => {
                ask(false);
                commit({ from, to, promotion });
              }}
            />
          </div>
          {row(orientation)}
        </div>
        {ended ? (
          <GameFinish
            game={ended}
            san={last?.san}
            replay={replay}
            whitePlayer={
              player === "w"
                ? { name: s.displayName || "You" }
                : { name: bot.name, bot }
            }
            blackPlayer={
              player === "b"
                ? { name: s.displayName || "You" }
                : { name: bot.name, bot }
            }
            onReview={() => setReviewing(true)}
          >
            {finishActions}
          </GameFinish>
        ) : (
          <aside className="match-panel">
            <div className="line status-line">
              <strong aria-live="polite">{status}</strong>
              <span title="Time control">{control.label}</span>
              <button
                className="icon"
                aria-label="Flip board"
                onClick={() => setFlip(!flip)}
              >
                <ArrowsClockwise />
              </button>
            </div>
            <div className="match-feedback">
              {!live && (
                <button className="primary w-full" onClick={() => seek(count)}>
                  <Play weight="fill" />
                  Return to live game
                </button>
              )}
              {!coach && !s.zen && s.botSpeech && (
                <div className="bot-bubble" aria-live="polite">
                  <p>{botLine}</p>
                </div>
              )}
              <div className="sr-only" aria-live="polite">
                {last && (last.color === "w" ? "White " : "Black ") + last.san}{" "}
                {chess.inCheck() ? "Check" : ""}
              </div>
              {failure && (
                <button className="sub" onClick={() => setFailure(false)}>
                  Retry bot move
                </button>
              )}
              {coach && (
                <div className="coach-note" aria-live="polite">
                  {lesson && (
                    <strong>
                      You played {lesson.san} ·{" "}
                      {MOVE_CLASSIFICATIONS[lesson.classification].label}{" "}
                    </strong>
                  )}
                  {failed ? "Analysis unavailable" : note}
                  {current && current.color !== player && (
                    <small className="block mt-1">
                      {bot.name} replied with {current.san}
                    </small>
                  )}
                </div>
              )}
              {coach && (
                <div className="desktop-moves">
                  <Timeline review={review} ply={view} select={seek} />
                </div>
              )}
              <div className="move-list desktop-moves" ref={list}>
                {!count ? (
                  <p>White to move</p>
                ) : (
                  moves.map((m, i) => (
                    <button
                      key={i}
                      aria-pressed={view === i + 1}
                      onClick={() => seek(i + 1)}
                    >
                      {i % 2 === 0 && <small>{i / 2 + 1}.</small>}
                      {m.san}
                    </button>
                  ))
                )}
              </div>
            </div>
            <div className="match-controls">
              <button
                className="icon"
                aria-label="Resign"
                title="Resign"
                onClick={() => setPanel("resign")}
              >
                <Flag />
              </button>
              <button
                className="icon"
                aria-label="End as draw"
                title="End as draw"
                onClick={() => setPanel("draw")}
              >
                <Handshake />
              </button>
              {coach && (
                <>
                  <button
                    className="icon"
                    disabled={undoAt < 0}
                    aria-label="Undo"
                    onClick={undo}
                  >
                    <ArrowCounterClockwise />
                  </button>
                  <button
                    className="icon"
                    disabled={turn !== player || !live || asking}
                    aria-label="Hint"
                    onClick={() => (hint ? setHint(null) : ask(true))}
                  >
                    <Lightbulb weight={hint ? "fill" : "regular"} />
                  </button>
                  <button
                    className="icon mobile-analysis"
                    aria-label="Analysis"
                    onClick={() => setPanel("analysis")}
                  >
                    <ChartLineUp />
                  </button>
                </>
              )}
              <button
                className="icon prev"
                aria-label="Previous move"
                disabled={view === 0}
                onClick={() => seek(view - 1)}
              >
                <CaretLeft />
              </button>
              <button
                className="icon"
                aria-label="Next move"
                disabled={live}
                onClick={() => seek(view + 1)}
              >
                <CaretRight />
              </button>
            </div>
          </aside>
        )}
      </main>
      {panel === "settings" && <Settings close={close} />}
      {panel === "analysis" && (
        <Sheet title="Analysis" close={close}>
          {review && <Timeline review={review} ply={view} select={seek} />}
          <p>{note}</p>
          <button className="sub mt-4" onClick={close}>
            View board
          </button>
        </Sheet>
      )}
      {(panel === "resign" || panel === "draw") && (
        <Sheet
          title={panel === "draw" ? "End as a draw?" : "Resign this game?"}
          close={close}
        >
          <p>
            {panel === "draw"
              ? "This saves a draw and ends the game."
              : "This counts as a loss."}
          </p>
          <div className="flex gap-2 mt-4">
            <button className="sub flex-1" onClick={close}>
              Keep playing
            </button>
            <button
              className="primary flex-1"
              onClick={() => {
                if (!flag(Date.now()))
                  finish(
                    panel === "draw" ? "draw" : player === "w" ? "b" : "w",
                    panel === "draw" ? "Draw" : "You resigned",
                    game,
                  );
              }}
            >
              Confirm
            </button>
          </div>
        </Sheet>
      )}
      <NamePromptModal
        open={
          hydrated &&
          !namePromptDismissed &&
          !ended &&
          isPlaceholderDisplayName(s.displayName)
        }
        eyebrow="CHESSWINK"
        title="What should we call you?"
        subtitle="Shown on your player bar and saved game reviews."
        submitLabel="Start playing"
        secondaryLabel="Continue as Guest"
        onSubmit={(chosenName) => {
          s.setDisplayName(chosenName);
          setNamePromptDismissed(true);
        }}
        onDismiss={() => setNamePromptDismissed(true)}
      />
    </div>
  );
}
