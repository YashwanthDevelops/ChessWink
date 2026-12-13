import { Chess } from "chess.js";
import type { SavedGameRecord, Side } from "@/store/useDesignStore";

export function parsePgnRecord(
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
  const name = (playerColor === "w" ? headers.Black : headers.White)?.trim();
  const opponentName = name && name !== "?" ? name : "Imported game";
  const rawResult = headers.Result?.trim();
  let result: SavedGameRecord["result"] = "unfinished";
  if (chess.isCheckmate()) {
    result = chess.turn() === playerColor ? "loss" : "win";
  } else if (rawResult === "1-0" || rawResult === "0-1") {
    result = (rawResult === "1-0") === (playerColor === "w") ? "win" : "loss";
  } else if (rawResult === "1/2-1/2" || chess.isDraw()) {
    result = "draw";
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
      id: "pgn-" + crypto.randomUUID(),
      createdAt: Date.now(),
      mode: "import",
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
