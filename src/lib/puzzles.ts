import type { Square } from "chess.js";

export interface TacticalPuzzle {
  id: string;
  title: string;
  theme: string;
  rating: number;
  fen: string;
  /** Solution sequence in UCI (`from`+`to`), alternating Player -> Opponent -> Player */
  solution: { from: Square; to: Square; promotion?: "q" | "r" | "b" | "n" }[];
  prompt: string;
  hintText: string;
  solvedNote: string;
}

export const TACTICAL_PUZZLES: readonly TacticalPuzzle[] = [
  {
    id: "pz-back-rank-1",
    title: "Back-Rank Knockout",
    theme: "Mate in 1",
    rating: 620,
    fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    solution: [{ from: "d1", to: "d8" }],
    prompt: "White to move · Spot the checkmate in 1",
    hintText: "Black's king is trapped behind its own pawns on the 8th rank.",
    solvedNote: "Rd8# — classic back-rank checkmate! Always give your king luft.",
  },
  {
    id: "pz-queen-kiss-1",
    title: "Queen Support Mate",
    theme: "Mate in 1",
    rating: 680,
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    solution: [{ from: "h5", to: "f7" }],
    prompt: "White to move · Deliver Scholar's Mate",
    hintText: "Both your queen and bishop aim directly at the weak f7 square.",
    solvedNote: "Qxf7# — f7 is the weakest square in the opening because only the king defends it.",
  },
  {
    id: "pz-knight-fork-1",
    title: "Royal Knight Fork",
    theme: "Knight Fork",
    rating: 820,
    fen: "r1b1k2r/ppppqppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 6",
    solution: [{ from: "f3", to: "g5" }],
    prompt: "White to move · Pressure the vulnerable f7 square",
    hintText: "Jump your knight forward to team up with your bishop on c4.",
    solvedNote: "Ng5! Doubles up on f7 immediately, threatening a devastating fork on the queen and rook.",
  },
  {
    id: "pz-rook-skewer-1",
    title: "Rook Skewer",
    theme: "Skewer",
    rating: 910,
    fen: "4k3/8/8/4q3/8/8/4R3/6K1 w - - 0 1",
    solution: [{ from: "e2", to: "e5" }],
    prompt: "White to move · Win the pinned Queen",
    hintText: "The black queen is pinned directly in front of her own king.",
    solvedNote: "Rxe5+! Pinning a high-value piece to the king wins clean material.",
  },
  {
    id: "pz-smother-1",
    title: "Smothered Mate",
    theme: "Mate in 1",
    rating: 960,
    fen: "6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "h6", to: "f7" }],
    prompt: "White to move · Deliver Smothered Mate",
    hintText: "Black's king on h8 is completely boxed in by its own rook and pawns.",
    solvedNote: "Nf7# — classic smothered checkmate! Knights leap straight over the wall.",
  },
  {
    id: "pz-mate-in-2-1",
    title: "Back-Rank Deflection",
    theme: "Mate in 2",
    rating: 1180,
    fen: "3r2k1/p4ppp/8/8/8/8/5PPP/2R1R1K1 w - - 0 1",
    solution: [
      { from: "e1", to: "e8" },
      { from: "d8", to: "e8" },
      { from: "c1", to: "e1" },
    ],
    prompt: "White to move · Overload the back-rank defender",
    hintText: "Sacrifice your first rook on e8 — your second rook finishes the job.",
    solvedNote: "Re8+!! Rxe8 Rxe8# — classic two-rook back-rank battery!",
  },
  {
    id: "pz-fork-king-rook",
    title: "King & Rook Fork",
    theme: "Fork",
    rating: 1050,
    fen: "r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1",
    solution: [{ from: "d5", to: "c7" }],
    prompt: "White to move · Fork King and Rook",
    hintText: "Your knight on d5 is one leap away from checking the king and hitting a8.",
    solvedNote: "Nxc7+! Classic royal fork winning the rook on a8 next move.",
  },
  {
    id: "pz-discovered-attack",
    title: "Hanging Queen Trap",
    theme: "Winning Capture",
    rating: 880,
    fen: "rnb1kbnr/ppp2ppp/8/3qp3/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 4",
    solution: [{ from: "c3", to: "d5" }],
    prompt: "White to move · Punish the unprotected Queen",
    hintText: "Black left their queen in the center without enough defenders.",
    solvedNote: "Nxd5! Always punish early queen sorties that forget defense.",
  },
] as const;
