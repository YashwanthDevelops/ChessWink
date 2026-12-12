export interface EndgameDrill {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  fen: string;
  goal: string;
  tip: string;
  defenderElo: number;
}

export const ENDGAME_DRILLS: readonly EndgameDrill[] = [
  {
    id: "eg-two-rooks",
    title: "Two-Rook Ladder Mate",
    difficulty: "Beginner",
    fen: "8/8/8/4k3/8/8/R7/1R4K1 w - - 0 1",
    goal: "Checkmate Black's king using your two rooks.",
    tip: "Alternate checks rank by rank to push the king to the edge of the board — don't leave a rook undefended.",
    defenderElo: 1400,
  },
  {
    id: "eg-queen-king",
    title: "Queen & King Checkmate",
    difficulty: "Beginner",
    fen: "8/8/8/3k4/8/8/4Q3/4K3 w - - 0 1",
    goal: "Force the king to the edge and deliver checkmate without stalemating.",
    tip: "Keep your queen a knight's jump away from the enemy king to shrink its box, then bring your king in for the mate.",
    defenderElo: 1500,
  },
  {
    id: "eg-rook-king",
    title: "Rook & King Checkmate",
    difficulty: "Intermediate",
    fen: "8/8/8/3k4/8/8/8/R3K3 w - - 0 1",
    goal: "Use opposition and your rook to box the king in and checkmate.",
    tip: "Cut off the king along a rank or file, then align your kings in opposition before delivering the edge check.",
    defenderElo: 1600,
  },
  {
    id: "eg-king-pawn",
    title: "King & Pawn Opposition",
    difficulty: "Intermediate",
    fen: "4k3/8/8/8/4P3/4K3/8/8 w - - 0 1",
    goal: "Escort your pawn to promotion and convert the win.",
    tip: "Keep your king IN FRONT of the pawn and seize key squares ahead of it before pushing.",
    defenderElo: 1650,
  },
  {
    id: "eg-outside-passer",
    title: "Passed Pawn Conversion",
    difficulty: "Intermediate",
    fen: "8/5pk1/8/P7/8/6K1/5P2/8 w - - 0 1",
    goal: "Use your outside passed a-pawn to deflect Black's king and win.",
    tip: "Push the a-pawn to lure Black's king far away while your king invades the kingside.",
    defenderElo: 1700,
  },
  {
    id: "eg-lucena",
    title: "The Lucena Bridge",
    difficulty: "Advanced",
    fen: "1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1",
    goal: "Build the classic bridge with your rook and promote the b-pawn.",
    tip: "First cut off Black's king with Re2/Rc1 or check, then place your rook on the 4th rank to shield checks.",
    defenderElo: 1850,
  },
] as const;
