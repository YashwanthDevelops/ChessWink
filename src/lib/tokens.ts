export type BoardThemeId = "taketake" | "sage" | "slate" | "walnut";
export type UiThemeId = "dark" | "light";
export type SummaryMode = "hidden" | "live";

export interface BoardThemeMeta {
  id: BoardThemeId;
  name: string;
  shortName: string;
  subtitle: string;
  lightSwatch: string;
  darkSwatch: string;
  backdropSwatch: string;
}

export const BOARD_THEMES: readonly BoardThemeMeta[] = [
  {
    id: "taketake",
    name: "Violet",
    shortName: "Violet",
    subtitle: "Signature lavender & indigo",
    lightSwatch: "#ADAFE0",
    darkSwatch: "#5C44D9",
    backdropSwatch: "#180B3D",
  },
  {
    id: "sage",
    name: "Classic green",
    shortName: "Green",
    subtitle: "Eucalyptus green & alabaster",
    lightSwatch: "#EBECD0",
    darkSwatch: "#739552",
    backdropSwatch: "#0D1712",
  },
  {
    id: "slate",
    name: "Architectural Slate",
    shortName: "Slate",
    subtitle: "Mineral blue-grey & chalk",
    lightSwatch: "#DEE3E8",
    darkSwatch: "#667F94",
    backdropSwatch: "#0F161E",
  },
  {
    id: "walnut",
    name: "Classic Walnut",
    shortName: "Walnut",
    subtitle: "Tournament wood & ivory",
    lightSwatch: "#F0D9B5",
    darkSwatch: "#9B6D47",
    backdropSwatch: "#1B130E",
  },
] as const;

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "book"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "miss";

export interface MoveBadgeMeta {
  id: MoveClassification;
  label: string;
  symbol: string;
  colorVar: string;
  inkVar: string;
  coachLine: string;
}

export const MOVE_CLASSIFICATIONS: Record<MoveClassification, MoveBadgeMeta> = {
  brilliant: {
    id: "brilliant",
    label: "Brilliant",
    symbol: "!!",
    colorVar: "var(--move-brilliant)",
    inkVar: "var(--move-brilliant-ink)",
    coachLine: "A bold tactical sacrifice that blows open the position.",
  },
  great: {
    id: "great",
    label: "Great",
    symbol: "!",
    colorVar: "var(--move-great)",
    inkVar: "var(--move-great-ink)",
    coachLine: "The only forcing move that seizes a clear advantage.",
  },
  best: {
    id: "best",
    label: "Best",
    symbol: "★",
    colorVar: "var(--move-best)",
    inkVar: "var(--move-best-ink)",
    coachLine: "Top choice — activates your pieces cleanly.",
  },
  book: {
    id: "book",
    label: "Book",
    symbol: "B",
    colorVar: "var(--move-book)",
    inkVar: "var(--move-book-ink)",
    coachLine: "Classic opening theory — healthy center and development.",
  },
  good: {
    id: "good",
    label: "Good",
    symbol: "✓",
    colorVar: "var(--move-good)",
    inkVar: "var(--move-good-ink)",
    coachLine: "Solid, practical move that keeps your position steady.",
  },
  inaccuracy: {
    id: "inaccuracy",
    label: "Inaccuracy",
    symbol: "?!",
    colorVar: "var(--move-inaccuracy)",
    inkVar: "var(--move-inaccuracy-ink)",
    coachLine: "Playable, though a sharper developing move was available.",
  },
  mistake: {
    id: "mistake",
    label: "Mistake",
    symbol: "?",
    colorVar: "var(--move-mistake)",
    inkVar: "var(--move-mistake-ink)",
    coachLine: "Gives up key central control and lets your opponent counter.",
  },
  blunder: {
    id: "blunder",
    label: "Blunder",
    symbol: "??",
    colorVar: "var(--move-blunder)",
    inkVar: "var(--move-blunder-ink)",
    coachLine: "Drops material or allows a decisive tactical refutation.",
  },
  miss: {
    id: "miss",
    label: "Miss",
    symbol: "×",
    colorVar: "var(--move-miss)",
    inkVar: "var(--move-miss-ink)",
    coachLine: "Missed an immediate tactical knockout that won big.",
  },
};

export interface BotProfile {
  id: string;
  level: number;
  name: string;
  elo: number;
  tier: "Beginner" | "Casual" | "Intermediate" | "Advanced" | "Master";
  tagline: string;
  bio: string;
  avatarBg: string;
  avatarEye: string;
  eyeStyle: "round" | "wide" | "narrow" | "angry" | "visor";
  /** Engine calibration parameters */
  depth: number;
  blunderRate: number;
  noiseCp: number;
  aggression: number;
  chatter: {
    opening: string;
    capture: string;
    blundered: string;
    win: string;
    loss: string;
  };
}

export const BOT_ROSTER: readonly BotProfile[] = [
  {
    id: "milo-250",
    level: 1,
    name: "Milo",
    elo: 250,
    tier: "Beginner",
    tagline: "Pushes edge pawns & overlooks forks",
    bio: "Just learned how the knight moves. Often leaves pieces undefended so you can practice spotting free captures.",
    avatarBg: "#60D394",
    avatarEye: "#112218",
    eyeStyle: "round",
    depth: 1,
    blunderRate: 0.42,
    noiseCp: 260,
    aggression: 0.2,
    chatter: {
      opening: "Let's have a fun game! I'm still figuring out the knight.",
      capture: "Ooh, I saw that one!",
      blundered: "Wait… did I just leave that piece hanging?",
      win: "Whoa, I actually won! Rematch?",
      loss: "Nice checkmate! You caught every slip I made.",
    },
  },
  {
    id: "pip-450",
    level: 2,
    name: "Pip",
    elo: 450,
    tier: "Beginner",
    tagline: "Loves early queen raids & pawn storms",
    bio: "Brings the queen out early and plays fearlessly, but forgets to defend the back rank.",
    avatarBg: "#8E7BFF",
    avatarEye: "#160D2E",
    eyeStyle: "wide",
    depth: 1,
    blunderRate: 0.32,
    noiseCp: 195,
    aggression: 0.55,
    chatter: {
      opening: "Here comes the attack! Hope you're ready.",
      capture: "Yoink! That piece is mine.",
      blundered: "Ugh, walked straight into that one.",
      win: "Fast attack paid off!",
      loss: "Good defense — you shut down my queen raid.",
    },
  },
  {
    id: "tara-650",
    level: 3,
    name: "Tara",
    elo: 650,
    tier: "Beginner",
    tagline: "Spots 1-move captures, misses pins",
    bio: "Grabs hanging pieces reliably and castles early, making her the perfect milestone for beginners.",
    avatarBg: "#FF785A",
    avatarEye: "#260F09",
    eyeStyle: "round",
    depth: 1,
    blunderRate: 0.22,
    noiseCp: 140,
    aggression: 0.35,
    chatter: {
      opening: "Clean opening! Let's see who controls the center.",
      capture: "Never leave a free piece on my watch.",
      blundered: "Ah! I didn't see that tactic coming.",
      win: "Solid game — watch those undefended squares!",
      loss: "Well played! You're ready for Casual bots.",
    },
  },
  {
    id: "nora-900",
    level: 4,
    name: "Nora",
    elo: 900,
    tier: "Casual",
    tagline: "Trades down cleanly & loves knight forks",
    bio: "Develops smoothly and loves trading queens when ahead. Punishes careless pawn pushes.",
    avatarBg: "#38BDF8",
    avatarEye: "#0A1B26",
    eyeStyle: "narrow",
    depth: 2,
    blunderRate: 0.14,
    noiseCp: 95,
    aggression: 0.4,
    chatter: {
      opening: "Knights before bishops — classic principles.",
      capture: "Happy to simplify from here.",
      blundered: "Sharp eye! You really punished that slip.",
      win: "Endgame discipline wins games.",
      loss: "Great tactical vision! You outplayed me cleanly.",
    },
  },
  {
    id: "leo-1150",
    level: 5,
    name: "Leo",
    elo: 1150,
    tier: "Casual",
    tagline: "Plays sharp gambits & open diagonals",
    bio: "Fights for initiative on every turn. Keep your king safe and look out for bishop skewers.",
    avatarBg: "#F5B841",
    avatarEye: "#231906",
    eyeStyle: "angry",
    depth: 2,
    blunderRate: 0.08,
    noiseCp: 68,
    aggression: 0.72,
    chatter: {
      opening: "Open lines, sharp tactics — my favorite kind of chess.",
      capture: "Cracking the position wide open!",
      blundered: "Whoa, brilliant counterpunch!",
      win: "The attack crashed through!",
      loss: "Ice-cold defense. Respect!",
    },
  },
  {
    id: "soren-1400",
    level: 6,
    name: "Soren",
    elo: 1400,
    tier: "Intermediate",
    tagline: "Solid Italian openings & patient squeezes",
    bio: "Rarely drops pieces in one move and consistently improves his worst-placed piece.",
    avatarBg: "#2DD4BF",
    avatarEye: "#0A201E",
    eyeStyle: "narrow",
    depth: 2,
    blunderRate: 0.04,
    noiseCp: 42,
    aggression: 0.42,
    chatter: {
      opening: "Let's test your opening structure.",
      capture: "That improves my pawn structure nicely.",
      blundered: "Impressive calculation — I underestimated that.",
      win: "Small advantages add up fast.",
      loss: "Clean positional win. You played above 1400!",
    },
  },
  {
    id: "maya-1650",
    level: 7,
    name: "Maya",
    elo: 1650,
    tier: "Intermediate",
    tagline: "Punishes weak squares & back-rank gaps",
    bio: "Calculates 3-ply tactical sequences and converts extra pawns relentlessly.",
    avatarBg: "#F472B6",
    avatarEye: "#290D1D",
    eyeStyle: "visor",
    depth: 3,
    blunderRate: 0.02,
    noiseCp: 26,
    aggression: 0.55,
    chatter: {
      opening: "Precision matters from move one.",
      capture: "Tactically forced.",
      blundered: "Now that was a genuinely strong find.",
      win: "Precision beats hope every time.",
      loss: "Superb tactics — you earned that crown.",
    },
  },
  {
    id: "klara-1950",
    level: 8,
    name: "Klara",
    elo: 1950,
    tier: "Advanced",
    tagline: "Relentless kingside attacks & sacrifices",
    bio: "Club-level powerhouse. Coordinates rooks and bishops with surgical precision.",
    avatarBg: "#FB7185",
    avatarEye: "#280B10",
    eyeStyle: "angry",
    depth: 3,
    blunderRate: 0.01,
    noiseCp: 14,
    aggression: 0.78,
    chatter: {
      opening: "Your king won't stay comfortable for long.",
      capture: "Every piece joins the attack.",
      blundered: "A master-level resource!",
      win: "Checkmate was inevitable once the f-file opened.",
      loss: "Remarkable play — you held firm and struck back.",
    },
  },
  {
    id: "viktor-2250",
    level: 9,
    name: "Viktor",
    elo: 2250,
    tier: "Master",
    tagline: "Clinical master calculation & endgames",
    bio: "Plays disciplined, unforgiving chess across all three phases. Zero free mistakes.",
    avatarBg: "#A78BFA",
    avatarEye: "#160F29",
    eyeStyle: "visor",
    depth: 4,
    blunderRate: 0,
    noiseCp: 5,
    aggression: 0.5,
    chatter: {
      opening: "Show me your best preparation.",
      capture: "Accurate and forcing.",
      blundered: "Bravo — that was truly grandmaster-level.",
      win: "Technique decided it in the endgame.",
      loss: "Extraordinary victory. You conquered ChessWink's Master tier.",
    },
  },
] as const;

export interface TimeControlPreset {
  id: string;
  label: string;
  category: "Bullet" | "Blitz" | "Rapid" | "Casual";
  baseSec: number;
  incSec: number;
}

export const TIME_PRESETS: readonly TimeControlPreset[] = [
  { id: "1+0", label: "1 + 0", category: "Bullet", baseSec: 60, incSec: 0 },
  { id: "2+1", label: "2 + 1", category: "Bullet", baseSec: 120, incSec: 1 },
  { id: "3+0", label: "3 + 0", category: "Blitz", baseSec: 180, incSec: 0 },
  { id: "3+2", label: "3 + 2", category: "Blitz", baseSec: 180, incSec: 2 },
  { id: "5+0", label: "5 + 0", category: "Blitz", baseSec: 300, incSec: 0 },
  { id: "10+0", label: "10 + 0", category: "Rapid", baseSec: 600, incSec: 0 },
  {
    id: "15+10",
    label: "15 + 10",
    category: "Rapid",
    baseSec: 900,
    incSec: 10,
  },
  {
    id: "untimed",
    label: "Untimed",
    category: "Casual",
    baseSec: 0,
    incSec: 0,
  },
] as const;
