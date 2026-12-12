export interface EndgameDrill {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  fen: string;
  goal: string;
  tip: string;
}

export const ENDGAME_DRILLS: readonly EndgameDrill[] = [
  {
    id: "drill-two-rooks",
    title: "Two-Rook Ladder Mate",
    difficulty: "Beginner",
    fen: "4k3/8/8/8/8/8/R6R/4K3 w - - 0 1",
    goal: "Checkmate Black's king using your two rooks.",
    tip: "Cut the king off rank by rank, alternating checks like climbing a ladder.",
  },
  {
    id: "drill-queen-king",
    title: "Queen & King Checkmate",
    difficulty: "Beginner",
    fen: "8/8/8/4k3/8/8/3Q4/4K3 w - - 0 1",
    goal: "Box the king onto the edge and checkmate with your Queen + King.",
    tip: "Keep your queen a knight's jump away to shrink the box — watch out for stalemate!",
  },
  {
    id: "drill-rook-king",
    title: "Rook & King Checkmate",
    difficulty: "Intermediate",
    fen: "8/8/8/3k4/8/8/1R6/4K3 w - - 0 1",
    goal: "Drive the king to the edge with Rook + King opposition.",
    tip: "Cut off a rank with your rook, bring your king directly opposite, then deliver check.",
  },
  {
    id: "drill-pawn-promo",
    title: "King & Pawn Promotion",
    difficulty: "Intermediate",
    fen: "8/8/4k3/8/4P3/4K3/8/8 w - - 0 1",
    goal: "Escort your e-pawn to promote and win.",
    tip: "Lead with your king in front of the pawn to seize the key squares.",
  },
  {
    id: "drill-lucena",
    title: "The Lucena Bridge",
    difficulty: "Advanced",
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
    goal: "Build the bridge to promote your b7 pawn safely.",
    tip: "Cut off Black's king first, then place your rook on the 4th rank to shield checks.",
  },
] as const;
