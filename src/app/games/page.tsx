"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Chess } from "chess.js";
import { CaretRight, Play, UploadSimple, Sparkle } from "@phosphor-icons/react";
import { StaticMiniBoard } from "@/components/chess/StaticMiniBoard";
import { SummaryReviewPanel } from "@/components/play/SummaryReviewPanel";
import { Sheet } from "@/components/ui/Sheet";
import {
  useDesignStore,
  type SavedGameRecord,
  type Side,
} from "@/store/useDesignStore";

function parsePgnRecord(
  rawPgn: string,
  playerColor: Side,
): { ok: true; record: SavedGameRecord } | { ok: false; error: string } {
  const trimmed = rawPgn.trim();
  if (!trimmed) return { ok: false, error: "Paste a PGN to analyze." };

  const chess = new Chess();
  try {
    chess.loadPgn(trimmed);
  } catch {
    return {
      ok: false,
      error: "Could not read that PGN. Check that the moves are valid SAN.",
    };
  }

  const moves = chess.history();
  if (moves.length === 0) {
    return { ok: false, error: "No chess moves found in this PGN." };
  }

  const headers = chess.header();
  const opponentName =
    (playerColor === "w" ? headers.Black : headers.White)?.trim() ||
    "Imported Game";
  const rawResult = headers.Result?.trim();
  let result: SavedGameRecord["result"] = "draw";
  if (rawResult === "1-0") {
    result = playerColor === "w" ? "win" : "loss";
  } else if (rawResult === "0-1") {
    result = playerColor === "b" ? "win" : "loss";
  } else if (chess.isCheckmate()) {
    const winner: Side = chess.turn() === "w" ? "b" : "w";
    result = winner === playerColor ? "win" : "loss";
  }

  const termination =
    headers.Termination?.trim() ||
    (chess.isCheckmate()
      ? "Checkmate"
      : chess.isDraw()
        ? "Draw"
        : "Imported PGN");

  return {
    ok: true,
    record: {
      id: "pgn-" + Date.now(),
      createdAt: Date.now(),
      mode: "friend",
      opponentName,
      playerColor,
      result,
      termination,
      timeControlLabel: headers.TimeControl?.trim() || "Imported",
      summaryModeUsed: "coach",
      pgn: chess.pgn(),
      fen: chess.fen(),
    },
  };
}

function History() {
  const { savedGames, active, saveCompletedGame } = useDesignStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("review");
  const retryPlyValue = Number(searchParams.get("retry"));
  const startRetry = Number.isInteger(retryPlyValue) && retryPlyValue > 0;
  const game = savedGames.find((g) => g.id === id);

  const [importing, setImporting] = useState(false);
  const [pgnText, setPgnText] = useState("");
  const [side, setSide] = useState<Side>("w");
  const [error, setError] = useState("");

  function submitImport(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parsePgnRecord(pgnText, side);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    saveCompletedGame(parsed.record);
    setImporting(false);
    setPgnText("");
    setError("");
    router.push("/games?review=" + encodeURIComponent(parsed.record.id));
  }

  if (game)
    return (
      <SummaryReviewPanel
        key={`${game.id}-${startRetry ? retryPlyValue : "final"}`}
        game={game}
        initialPly={startRetry ? retryPlyValue : undefined}
        startRetry={startRetry}
      >
        <Link
          className="primary"
          href={game.mode === "friend" ? "/friends" : "/bots"}
        >
          Play again
        </Link>
      </SummaryReviewPanel>
    );

  return (
    <>
      <div className="wrap">
        <div className="line">
          <h1>Games</h1>
          <button
            type="button"
            className="sub"
            onClick={() => {
              setError("");
              setImporting(true);
            }}
          >
            <UploadSimple />
            Import PGN
          </button>
        </div>

        {active && (
          <Link className="resume mt-5" href="/play?resume=1">
            Continue your game
            <CaretRight />
          </Link>
        )}

        {!savedGames.length ? (
          <section className="panel empty">
            <h2>Finish a game or import a PGN to review it with Stockfish.</h2>
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              <Link
                className="primary"
                href={active ? "/play?resume=1" : "/bots"}
              >
                <Play weight="fill" />
                Play
              </Link>
              <button
                type="button"
                className="sub"
                onClick={() => {
                  setError("");
                  setImporting(true);
                }}
              >
                <UploadSimple />
                Import PGN
              </button>
            </div>
          </section>
        ) : (
          <>
            <p className="muted">
              Your last 40 games are stored on this device.
            </p>
            <div className="history">
              {savedGames.map((g) => {
                const chess = new Chess();
                if (!g.fen && g.pgn) chess.loadPgn(g.pgn);
                return (
                  <Link href={"/games?review=" + g.id} key={g.id}>
                    <div aria-hidden="true" className="thumb">
                      <StaticMiniBoard
                        fen={g.fen ?? chess.fen()}
                        orientation={g.playerColor}
                      />
                    </div>
                    <span>
                      <strong>{g.opponentName}</strong>
                      <small>
                        {new Date(g.createdAt).toLocaleDateString()} ·{" "}
                        {g.timeControlLabel}
                      </small>
                      <small>
                        {g.lesson ??
                          (g.termination.toLowerCase() === g.result
                            ? "Open review"
                            : g.termination)}
                      </small>
                    </span>
                    <b data-result={g.result}>{g.result}</b>
                    <CaretRight />
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>

      {importing && (
        <Sheet title="Import PGN" close={() => setImporting(false)}>
          <form className="setup" onSubmit={submitImport}>
            <p className="muted" style={{ marginTop: 0 }}>
              Paste any game from Chess.com, Lichess, or over-the-board play for
              a free Stockfish 19 Game Review.
            </p>
            <div>
              <h3>Your color</h3>
              <div className="segments">
                <button
                  type="button"
                  aria-pressed={side === "w"}
                  onClick={() => setSide("w")}
                >
                  White
                </button>
                <button
                  type="button"
                  aria-pressed={side === "b"}
                  onClick={() => setSide("b")}
                >
                  Black
                </button>
              </div>
            </div>
            <div>
              <h3>PGN text</h3>
              <textarea
                className="pgn-textarea"
                rows={6}
                placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6..."
                value={pgnText}
                onChange={(e) => {
                  setPgnText(e.target.value);
                  if (error) setError("");
                }}
              />
            </div>
            {error && (
              <p className="muted" role="alert" style={{ color: "#f87171" }}>
                {error}
              </p>
            )}
            <button type="submit" className="primary w-full">
              <Sparkle weight="fill" />
              Review with Stockfish
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}
export default function Games() {
  return (
    <Suspense>
      <History />
    </Suspense>
  );
}
