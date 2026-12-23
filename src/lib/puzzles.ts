import type { Square } from "chess.js";

export interface PuzzleStep {
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
}

export interface TacticalPuzzle {
  id: string;
  title: string;
  theme: string;
  /** All matching tactical themes (for Chess.com-style multi-tag filtering) */
  themes?: readonly string[];
  rating: number;
  /** Position right when it becomes the player's turn to find the tactic */
  fen: string;
  /** Pre-blunder position before the opponent's setup move */
  preFen?: string;
  /** Opponent's last move that sets up the puzzle (animated on load) */
  setupMove?: PuzzleStep;
  /** SAN of the opponent's setup move (e.g. "Bxg3") */
  setupMoveSan?: string;
  /** Solution sequence in UCI (`from`+`to`), alternating Player -> Opponent -> Player */
  solution: PuzzleStep[];
  prompt: string;
  hintText: string;
  solvedNote: string;
  /** Optional motif tag (e.g. "backRankMate", "fork", "sacrifice") */
  motif?: string;
  /** True for real-game Stockfish-verified puzzles (hide theme spoiler until solved in "All" mode) */
  isRealGame?: boolean;
}

export const PUZZLE_THEMES = [
  "All",
  "Mate in 1",
  "Mate in 2",
  "Mate in 3+",
  "Fork",
  "Pin",
  "Skewer",
  "Discovered Attack",
  "Sacrifice",
  "Deflection",
  "Back Rank",
  "Promotion",
  "Endgame",
  "Winning Capture",
] as const;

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
    solvedNote:
      "Rd8# — classic back-rank checkmate! Always give your king luft.",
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
    solvedNote:
      "Qxf7# — f7 is the weakest square in the opening because only the king defends it.",
  },
  {
    id: "pz-knight-fork-1",
    title: "Pressure on f7",
    theme: "Fork",
    rating: 820,
    fen: "r1b1k2r/ppppqppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 6",
    solution: [{ from: "f3", to: "g5" }],
    prompt: "White to move · Pressure the vulnerable f7 square",
    hintText: "Jump your knight forward to team up with your bishop on c4.",
    solvedNote:
      "Ng5! Doubles up on f7 immediately, forcing Black onto the defensive.",
  },
  {
    id: "pz-rook-skewer-1",
    title: "Rook Pin",
    theme: "Pin",
    rating: 910,
    fen: "4k3/8/8/4q3/8/8/4R3/6K1 w - - 0 1",
    solution: [{ from: "e2", to: "e5" }],
    prompt: "White to move · Win the pinned Queen",
    hintText: "The black queen is pinned directly in front of her own king.",
    solvedNote:
      "Rxe5+! Pinning a high-value piece to the king wins clean material.",
  },
  {
    id: "pz-smother-1",
    title: "Smothered Mate",
    theme: "Mate in 1",
    rating: 960,
    fen: "6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "h6", to: "f7" }],
    prompt: "White to move · Deliver Smothered Mate",
    hintText:
      "Black's king on h8 is completely boxed in by its own rook and pawns.",
    solvedNote:
      "Nf7# — classic smothered checkmate! Knights leap straight over the wall.",
  },
  {
    id: "pz-mate-in-2-1",
    title: "Back-Rank Deflection",
    theme: "Mate in 2",
    rating: 1180,
    fen: "3r2k1/p4ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1",
    solution: [
      { from: "e2", to: "e8" },
      { from: "d8", to: "e8" },
      { from: "e1", to: "e8" },
    ],
    prompt: "White to move · Overload the back-rank defender",
    hintText:
      "Sacrifice your first rook on e8 — your second rook finishes the job.",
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
    hintText:
      "Your knight on d5 is one leap away from checking the king and hitting a8.",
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
  {
    id: "pz-ladder-mate",
    title: "Two-Rook Ladder",
    theme: "Mate in 1",
    rating: 560,
    fen: "7k/R7/8/8/8/8/1R6/6K1 w - - 0 1",
    solution: [{ from: "b2", to: "b8" }],
    prompt: "White to move · Finish the ladder mate",
    hintText:
      "Your rook on a7 already seals the 7th rank — deliver the final check on rank 8.",
    solvedNote:
      "Rb8# — textbook ladder checkmate! Two rooks sweep the king off the edge.",
  },
  {
    id: "pz-queen-g7-mate",
    title: "Pawn-Assisted Mate",
    theme: "Mate in 1",
    rating: 610,
    fen: "5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "h6", to: "g7" }],
    prompt: "White to move · Mate on the dark squares",
    hintText: "Your f6 pawn protects g7 right in front of Black's king.",
    solvedNote:
      "Qg7# — a spearhead pawn on f6 creates unstoppable mating nets on g7.",
  },
  {
    id: "pz-arabian-mate",
    title: "Arabian Mate",
    theme: "Mate in 1",
    rating: 860,
    fen: "7k/5R2/5N2/8/8/8/6PP/6K1 w - - 0 1",
    solution: [{ from: "f7", to: "h7" }],
    prompt: "White to move · Team up Rook and Knight",
    hintText:
      "Your knight on f6 guards both h7 and the g8 escape square at the same time.",
    solvedNote:
      "Rh7# — the timeless Arabian Mate, one of chess's oldest patterns.",
  },
  {
    id: "pz-battery-g7-mate",
    title: "Long Diagonal Battery",
    theme: "Mate in 1",
    rating: 740,
    fen: "5r1k/6pp/7Q/8/8/2B5/5PPP/6K1 w - - 0 1",
    solution: [{ from: "h6", to: "g7" }],
    prompt: "White to move · Strike with Queen and Bishop",
    hintText: "Your bishop on c3 supports a direct queen strike on g7.",
    solvedNote:
      "Qxg7# — Queen + Bishop on the long diagonal is lethal against a cornered king.",
  },
  {
    id: "pz-opera-mate-1",
    title: "Opera Finish",
    theme: "Mate in 1",
    rating: 880,
    fen: "1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/3R2K1 w - - 0 1",
    solution: [{ from: "d1", to: "d8" }],
    prompt: "White to move · Deliver the Opera Mate",
    hintText: "Your g5 bishop covers both e7 and d8.",
    solvedNote:
      "Rd8# — Rook + Bishop Opera Mate! Black's own pieces block every flight square.",
  },
  {
    id: "pz-epaulette-mate",
    title: "Epaulette Mate",
    theme: "Mate in 1",
    rating: 840,
    fen: "3rkr2/8/8/8/6Q1/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "g4", to: "e6" }],
    prompt: "White to move · Trap the king between its rooks",
    hintText:
      "Check from two squares in front of the king so its own rooks seal the sides.",
    solvedNote:
      "Qe6# — Epaulette Mate! Black's rooks act like shoulder pads blocking escape.",
  },
  {
    id: "pz-bodens-mate",
    title: "Boden's Criss-Cross",
    theme: "Mate in 1",
    rating: 980,
    fen: "2kr4/p2p1ppp/8/8/5B2/8/PPP1BPPP/6K1 w - - 0 1",
    solution: [{ from: "e2", to: "a6" }],
    prompt: "White to move · Criss-cross both bishops",
    hintText: "Your dark-squared bishop already controls b8 and c7.",
    solvedNote:
      "Ba6# — Boden's Mate! Two bishops slicing across opposite diagonals end the game.",
  },
  {
    id: "pz-promotion-mate",
    title: "Crowning Check",
    theme: "Mate in 1",
    rating: 790,
    fen: "6k1/4Pppp/8/8/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "e7", to: "e8", promotion: "q" }],
    prompt: "White to move · Promote with immediate mate",
    hintText: "Push your passed pawn to the 8th rank and promote to a queen.",
    solvedNote: "e8=Q# — promotion directly into a back-rank checkmate!",
  },
  {
    id: "pz-mate2-queen-sac",
    title: "Queen Sacrifice Back Rank",
    theme: "Mate in 2",
    rating: 1220,
    fen: "3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
    solution: [
      { from: "e2", to: "e8" },
      { from: "d8", to: "e8" },
      { from: "e1", to: "e8" },
    ],
    prompt: "White to move · Sacrifice the queen for mate in 2",
    hintText:
      "Force Black's rook off the 8th rank defense with a bold check on e8.",
    solvedNote:
      "Qe8+!! Rxe8 Rxe8# — giving up the queen clears the road for the rook.",
  },
  {
    id: "pz-mate2-philidor",
    title: "Philidor's Legacy",
    theme: "Mate in 2",
    rating: 1360,
    fen: "5r1k/6pp/7N/8/8/1Q6/5PPP/6K1 w - - 0 1",
    solution: [
      { from: "b3", to: "g8" },
      { from: "f8", to: "g8" },
      { from: "h6", to: "f7" },
    ],
    prompt: "White to move · Force a smothered checkmate in 2",
    hintText:
      "Sacrifice your queen on g8 — your knight defends it so the rook must capture.",
    solvedNote:
      "Qg8+!! Rxg8 Nf7# — Philidor's Legacy, the most famous smothered mate in chess.",
  },
  {
    id: "pz-mate2-anastasia",
    title: "Anastasia's Mate",
    theme: "Mate in 2",
    rating: 1320,
    fen: "7k/4N1pp/8/7Q/8/4R3/5PPP/6K1 w - - 0 1",
    solution: [
      { from: "h5", to: "h7" },
      { from: "h8", to: "h7" },
      { from: "e3", to: "h3" },
    ],
    prompt: "White to move · Open the h-file for mate in 2",
    hintText:
      "Sacrifice the queen on h7 so your rook can swing to h3 with the knight sealing the g-file.",
    solvedNote:
      "Qxh7+!! Kxh7 Rh3# — classic Anastasia's Mate along the h-file!",
  },
  {
    id: "pz-mate2-rook-clearance",
    title: "Clearance on f8",
    theme: "Mate in 2",
    rating: 1260,
    fen: "Q4rk1/4pppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    solution: [
      { from: "a8", to: "f8" },
      { from: "g8", to: "f8" },
      { from: "d1", to: "d8" },
    ],
    prompt: "White to move · Drag the king onto the 8th rank",
    hintText:
      "Capture the f8 rook with your queen to strip the back-rank guard.",
    solvedNote:
      "Qxf8+!! Kxf8 Rd8# — eliminating the defender seals the 8th rank.",
  },
  {
    id: "pz-mate2-opera-immortal",
    title: "Morphy's Opera Immortal",
    theme: "Mate in 2",
    rating: 1420,
    fen: "4kb1r/p2n1ppp/2p5/4p1B1/4P3/1Q6/PPP2PPP/3R2K1 w - - 0 1",
    solution: [
      { from: "b3", to: "b8" },
      { from: "d7", to: "b8" },
      { from: "d1", to: "d8" },
    ],
    prompt: "White to move · Play Paul Morphy's famous queen sacrifice",
    hintText:
      "Deflect the d7 knight with Qb8+!! so your rook can land on d8 unchallenged.",
    solvedNote:
      "Qb8+!! Nxb8 Rd8# — Paul Morphy's legendary 1858 Paris Opera Game finish!",
  },
  {
    id: "pz-fork-royal-queen",
    title: "Royal Knight Fork",
    theme: "Fork",
    rating: 980,
    fen: "2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "d5", to: "e7" }],
    prompt: "White to move · Fork Black's King and Queen",
    hintText:
      "Find the square from which your knight checks g8 and attacks c8 at once.",
    solvedNote: "Ne7+! A clean royal fork that wins Black's queen on the spot.",
  },
  {
    id: "pz-fork-pawn-center",
    title: "Center Pawn Fork",
    theme: "Fork",
    rating: 760,
    fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 0 5",
    solution: [{ from: "d2", to: "d4" }],
    prompt: "White to move · Strike the center with a pawn fork",
    hintText:
      "Push your d-pawn two squares to attack both the bishop on c5 and pawn on e5.",
    solvedNote:
      "d4! The signature Italian Game central break that seizes the initiative.",
  },
  {
    id: "pz-fork-queen-rook",
    title: "Queen Check & Loose Rook",
    theme: "Fork",
    rating: 890,
    fen: "6k1/5pp1/7p/r7/8/5Q2/5PPP/6K1 w - - 0 1",
    solution: [{ from: "f3", to: "a8" }],
    prompt: "White to move · Check the king and win the rook",
    hintText:
      "Look at the a8 square — it checks the king on rank 8 and eyes the a5 rook.",
    solvedNote:
      "Qa8+! Double attacks with check are impossible for the opponent to ignore.",
  },
  {
    id: "pz-fork-family",
    title: "The Family Fork",
    theme: "Fork",
    rating: 1140,
    fen: "r3k3/ppp2ppp/4q3/3N4/8/8/5PPP/6K1 w - - 0 1",
    solution: [{ from: "d5", to: "c7" }],
    prompt: "White to move · Attack King, Queen, and Rook at once",
    hintText: "The c7 square hits e8, a8, and e6 simultaneously.",
    solvedNote:
      "Nxc7+! The iconic Family Fork attacking the entire royal family at once.",
  },
  {
    id: "pz-pin-bishop-queen",
    title: "Diagonal Queen Pin",
    theme: "Pin",
    rating: 850,
    fen: "6k1/6pp/4q3/8/8/8/2B2PPP/6K1 w - - 0 1",
    solution: [{ from: "c2", to: "b3" }],
    prompt: "White to move · Pin Black's queen to the king",
    hintText:
      "Slide your light-squared bishop onto the a2-g8 diagonal right in front of the queen.",
    solvedNote:
      "Bb3! Black's queen is frozen along the diagonal and cannot escape.",
  },
  {
    id: "pz-pin-rook-knight",
    title: "File Pin on the Knight",
    theme: "Pin",
    rating: 940,
    fen: "4k3/8/4n3/8/8/8/8/R5K1 w - - 0 1",
    solution: [{ from: "a1", to: "e1" }],
    prompt: "White to move · Pin the loose knight to the king",
    hintText:
      "Bring your rook onto the e-file where both king and knight stand.",
    solvedNote: "Re1! The knight on e6 is absolutely pinned and helpless.",
  },
  {
    id: "pz-pin-pile-on",
    title: "Pile Onto the Pinned Piece",
    theme: "Pin",
    rating: 1020,
    fen: "4k3/5ppp/4n3/8/3P4/8/5PPP/4R1K1 w - - 0 1",
    solution: [{ from: "d4", to: "d5" }],
    prompt: "White to move · Attack the pinned knight with a pawn",
    hintText:
      "Black's knight cannot move off the e-file — hit it with your cheapest piece.",
    solvedNote:
      "d5! 'PP on the PP' — put pressure on the pinned piece with a pawn.",
  },
  {
    id: "pz-pin-bishop-rook",
    title: "Bishop Pins the Rook",
    theme: "Pin",
    rating: 970,
    fen: "6k1/6pp/8/3r4/8/8/4BPPP/6K1 w - - 0 1",
    solution: [{ from: "e2", to: "c4" }],
    prompt: "White to move · Win the exchange with a pin",
    hintText: "Step onto c4 to pin the d5 rook directly to the g8 king.",
    solvedNote:
      "Bc4! Black loses the rook because moving it would expose the king.",
  },
  {
    id: "pz-skewer-rook-queen",
    title: "File Skewer Through the King",
    theme: "Skewer",
    rating: 930,
    fen: "4q3/8/8/4k3/8/8/5PPP/R5K1 w - - 0 1",
    solution: [{ from: "a1", to: "e1" }],
    prompt: "White to move · Skewer King and Queen",
    hintText:
      "Check the king along the e-file — once it steps aside, the queen behind it falls.",
    solvedNote:
      "Re1+! A skewer is the reverse of a pin: the more valuable piece stands in front.",
  },
  {
    id: "pz-skewer-bishop-rook",
    title: "Diagonal Bishop Skewer",
    theme: "Skewer",
    rating: 990,
    fen: "6r1/8/8/3k4/8/8/2B2PPP/6K1 w - - 0 1",
    solution: [{ from: "c2", to: "b3" }],
    prompt: "White to move · Skewer King and Rook on the diagonal",
    hintText: "Check the king on d5 from the a2-g8 diagonal.",
    solvedNote:
      "Bb3+! After the king moves away, Bxg8 picks up the rook for free.",
  },
  {
    id: "pz-skewer-rank-queen",
    title: "Seventh-Rank Skewer",
    theme: "Skewer",
    rating: 1080,
    fen: "8/2k4q/8/8/8/8/5PPP/R5K1 w - - 0 1",
    solution: [{ from: "a1", to: "a7" }],
    prompt: "White to move · Win the queen with a 7th-rank check",
    hintText: "Black's king and queen are aligned along the 7th rank.",
    solvedNote:
      "Ra7+! Invading the 7th rank skewers the king straight through to the queen.",
  },
  {
    id: "pz-skewer-queen-rook",
    title: "Queen Diagonal Skewer",
    theme: "Skewer",
    rating: 1120,
    fen: "1r6/8/8/4k3/8/8/5PP1/5K1Q w - - 0 1",
    solution: [{ from: "h1", to: "h2" }],
    prompt: "White to move · Skewer King and Rook across the board",
    hintText:
      "Slide your queen one square forward to check on the h2-b8 diagonal.",
    solvedNote:
      "Qh2+! Clean diagonal skewer that picks up the undefended b8 rook.",
  },
  {
    id: "pz-capture-undefended-rook",
    title: "Free Rook with Check",
    theme: "Winning Capture",
    rating: 640,
    fen: "4k3/5ppp/8/1r6/8/3B4/5PPP/6K1 w - - 0 1",
    solution: [{ from: "d3", to: "b5" }],
    prompt: "White to move · Capture the hanging rook",
    hintText: "Check every opponent piece — one of them has zero defenders.",
    solvedNote:
      "Bxb5+! Always scan for hanging pieces before playing a quiet move.",
  },
  {
    id: "pz-capture-free-knight",
    title: "Punish the Loose Knight",
    theme: "Winning Capture",
    rating: 780,
    fen: "r1bqkb1r/pppp1ppp/2n5/8/4Pn2/3P1N2/PPP2PPP/RNBQKB1R w KQkq - 0 5",
    solution: [{ from: "c1", to: "f4" }],
    prompt: "White to move · Win the undefended knight",
    hintText: "Your dark-squared bishop on c1 has an open diagonal to f4.",
    solvedNote:
      "Bxf4! Developing with a free capture puts you a full piece ahead.",
  },
  {
    id: "pz-capture-discovered-check",
    title: "Discovered Check Knockout",
    theme: "Winning Capture",
    rating: 1190,
    fen: "4k3/4q3/8/8/4B3/8/4R3/6K1 w - - 0 1",
    solution: [{ from: "e4", to: "c6" }],
    prompt: "White to move · Win Black's queen with a discovered attack",
    hintText:
      "Move your bishop with check so your rook on e2 attacks the queen while Black must answer check.",
    solvedNote:
      "Bc6+! Discovered attack with check — Black cannot save both king and queen.",
  },
] as const;
