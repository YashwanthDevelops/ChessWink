import { Chess } from "chess.js";
import { evaluateBoardCp, type EvaluatedMove } from "./chessEngine";

// Review always scores the complete legal move list, independently of device speed.
// Penalize the largest immediate material loss, discounting defended captures.
const value = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
export function reviewCandidates(fen: string): EvaluatedMove[] {
  const position = new Chess(fen);
  const side = position.turn(),
    sign = side === "w" ? 1 : -1;
  return position
    .moves({ verbose: true })
    .map((move) => {
      const next = new Chess(move.after);
      let score = evaluateBoardCp(next) * sign;
      if (!next.isGameOver()) {
        // A check can still hang the checking piece. Only legal evasions count.
        const evasions = next.inCheck() ? next.moves({ verbose: true }) : null;
        let loss = 0;
        for (const row of next.board())
          for (const p of row) {
            if (!p || p.color !== side || p.type === "k") continue;
            const attacks = evasions
              ? evasions
                  .filter((reply) => reply.to === p.square && reply.captured)
                  .map((reply) => reply.from)
              : next.attackers(p.square, next.turn());
            if (!attacks.length) continue;
            const cost = next.isAttacked(p.square, side)
              ? Math.min(...attacks.map((a) => value[next.get(a)!.type]))
              : 0;
            loss = Math.max(loss, value[p.type] - cost);
          }
        score -= loss;
        if (evasions) score += 15;
      }
      return { move, scoreSideCp: score, scoreWhiteCp: score * sign };
    })
    .sort((a, b) => b.scoreSideCp - a.scoreSideCp);
}
