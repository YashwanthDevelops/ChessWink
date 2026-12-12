import { analyzePgn, type AnalyzedMove } from "./reviewEngine";
import { pickBotMove, getBestHintMove } from "./chessEngine";
import type { BotProfile } from "../lib/tokens";
export type Job =
  | { type: "review"; pgn: string; player: "w" | "b" }
  | { type: "bot"; fen: string; bot: BotProfile }
  | { type: "hint"; fen: string };
let cached: AnalyzedMove[] = [];
self.onmessage = ({ data }: { data: Job }) => {
  try {
    if (data.type === "review") {
      const result = analyzePgn(data.pgn, cached, data.player);
      cached = result.moves;
      self.postMessage({ result, pgn: data.pgn, player: data.player });
    } else if (data.type === "bot") {
      const m = pickBotMove(data.fen, data.bot);
      self.postMessage(
        m ? { from: m.from, to: m.to, promotion: m.promotion } : null,
      );
    } else self.postMessage(getBestHintMove(data.fen));
  } catch {
    self.postMessage({ error: true });
  }
};
