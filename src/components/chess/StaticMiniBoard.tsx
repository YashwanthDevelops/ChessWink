"use client";
import { Chess } from "chess.js";
import { ChessPiece, toPieceCode } from "@/components/chess/ChessPiece";

export function StaticMiniBoard({
  fen,
  orientation = "w",
}: {
  fen: string;
  orientation?: "w" | "b";
}) {
  let grid: ReturnType<Chess["board"]>;
  try {
    grid = new Chess(fen).board();
  } catch {
    grid = new Chess().board();
  }

  return (
    <div
      className="chessboard relative aspect-square w-full overflow-hidden rounded-[10px] grid grid-cols-8 grid-rows-8"
      aria-hidden="true"
    >
      {Array.from({ length: 64 }).map((_, idx) => {
        const vr = Math.floor(idx / 8);
        const vc = idx % 8;
        const r = orientation === "w" ? vr : 7 - vr;
        const c = orientation === "w" ? vc : 7 - vc;
        const isLight = (vr + vc) % 2 === 0;
        const cell = grid[r][c];
        const code = cell ? toPieceCode(cell.color, cell.type) : null;

        return (
          <div
            key={idx}
            className="flex items-center justify-center"
            style={{
              backgroundColor: isLight
                ? "var(--board-light)"
                : "var(--board-dark)",
            }}
          >
            {code && <ChessPiece piece={code} className="w-[92%] h-[92%]" />}
          </div>
        );
      })}
    </div>
  );
}
