import type { BotProfile } from "@/lib/tokens";
import type { BotMood } from "@/components/chess/BotAvatar";

export type ChatterEvent =
  | "opening"
  | "botCapture"
  | "playerCapture"
  | "botCheck"
  | "playerCheck"
  | "castle"
  | "playerGreat"
  | "playerBlunder"
  | "botAhead"
  | "botBehind"
  | "midgame"
  | "endgame";

const SHARED_LINES: Record<ChatterEvent, readonly string[]> = {
  opening: [
    "Good luck! Let's play a sharp one.",
    "Classic start — let's see what opening you prefer.",
    "Alright, pieces out and fight for the center!",
    "Clean opening move. I'm ready for whatever you've got.",
  ],
  botCapture: [
    "Ooh, I'll gladly take that piece!",
    "Free material? Don't mind if I do.",
    "Snagged it! Keep an eye on your defenders.",
    "That trade works nicely for me.",
    "Scooped! Every piece counts.",
  ],
  playerCapture: [
    "Hey! I was using that piece!",
    "Nice capture — I'll have to work harder now.",
    "Ouch, good eye spotting that.",
    "Fair trade, let's see where this leads.",
    "Alright, you got me there. Counterattack time!",
  ],
  botCheck: [
    "Check! Watch your king.",
    "Check! Let's see where the king runs.",
    "Knock knock — check!",
    "Keeping the pressure on your king!",
  ],
  playerCheck: [
    "Whoa, check! Let me tuck my king away.",
    "Sharp check — stepping out of danger.",
    "Alright, alright, moving the king!",
    "Nice check, you're keeping me on my toes.",
  ],
  castle: [
    "Smart castling — king safety first.",
    "Tucking the king away! Now the real battle starts.",
    "Safe king, active rooks. Textbook!",
  ],
  playerGreat: [
    "Whoa, what a move! That was super sharp.",
    "Impressive find — I didn't expect that one!",
    "Okay, that's a seriously strong move.",
    "Respect! That put real pressure on my position.",
  ],
  playerBlunder: [
    "Hmm… are you sure about that square?",
    "Wait a second — I think you left me an opening!",
    "Ooh, I spot a chance here!",
    "Careful! Check all your loose pieces.",
  ],
  botAhead: [
    "I'm liking my position here!",
    "Up material — time to simplify cleanly.",
    "My pieces are really working together now.",
  ],
  botBehind: [
    "You're ahead, but I'm not giving up yet!",
    "Down material… time to look for a trick!",
    "Tough spot for me — let's see if I can defend.",
  ],
  midgame: [
    "Interesting position — lots of ideas on the board.",
    "Every tempo matters in this middlegame.",
    "Let's see who breaks through first.",
    "Thinking carefully about my piece coordination here.",
  ],
  endgame: [
    "Endgame time — every single pawn is a future queen!",
    "Activate the king! Endgames are all about precision.",
    "Down to the final pieces — let's see who calculates best.",
  ],
};

const PERSONALITY_LINES: Record<
  string,
  Partial<Record<ChatterEvent, readonly string[]>>
> = {
  "milo-250": {
    opening: [
      "Hi! I'm Milo — still learning how the horsey jumps!",
      "Let's have a super fun game!",
    ],
    playerCapture: [
      "Wait… was that piece undefended? Oops!",
      "Aww, you caught my piece! Good job!",
    ],
    botCapture: ["Whoa, I actually saw a free capture!", "Yay! Got one!"],
  },
  "pip-450": {
    opening: [
      "Hope you're ready — I love fast attacks!",
      "No slow games today, I'm coming straight for your king!",
    ],
    botCheck: ["Boom! Check!", "Attack mode activated — check!"],
  },
  "tara-650": {
    opening: [
      "Let's play clean chess — watch those hanging pieces!",
      "Center pawns first, knights before bishops!",
    ],
    playerBlunder: [
      "Never leave a free piece on my watch!",
      "Aha! Always scan for undefended squares!",
    ],
  },
  "nora-900": {
    opening: [
      "Knights out, castle early — let's play a crisp game.",
      "Ready for a clean positional battle?",
    ],
    botAhead: ["Happy to trade down from here."],
  },
  "leo-1150": {
    opening: [
      "Open lines and sharp tactics — my favorite kind of chess!",
      "Let's make this board catch fire!",
    ],
    botCheck: ["Cracking the position wide open — check!"],
  },
  "soren-1400": {
    opening: [
      "Let's test your opening structure today.",
      "Solid development wins games — show me your plan.",
    ],
    midgame: ["Improving my worst-placed piece one step at a time."],
  },
  "maya-1650": {
    opening: [
      "Precision matters from move one. Good luck!",
      "Let's see how you handle tactical pressure.",
    ],
    playerGreat: ["Now that was a genuinely strong tactical find."],
  },
  "klara-1950": {
    opening: [
      "Your king won't stay comfortable for long.",
      "Every piece joins the attack — let's begin.",
    ],
    botCheck: ["The attack is crashing through — check!"],
  },
  "viktor-2250": {
    opening: [
      "Show me your best preparation.",
      "Disciplined chess across all three phases. Begin.",
    ],
    endgame: ["Technique decides the endgame."],
    playerGreat: ["Bravo — a truly master-level resource."],
  },
};

export function moodForEvent(event: ChatterEvent): BotMood {
  switch (event) {
    case "botCapture":
    case "botCheck":
    case "botAhead":
    case "playerBlunder":
      return "happy";
    case "playerCapture":
    case "playerCheck":
    case "playerGreat":
    case "botBehind":
      return "surprised";
    default:
      return "idle";
  }
}

export function pickBotChatter(
  bot: BotProfile,
  event: ChatterEvent,
  used: Set<string>,
  openingName?: string,
): string {
  if (
    event === "opening" &&
    openingName &&
    openingName !== "Custom Opening" &&
    openingName !== "Starting Position"
  ) {
    const line = `Ah, the ${openingName}! Classic choice.`;
    if (!used.has(line)) {
      used.add(line);
      return line;
    }
  }

  const custom = PERSONALITY_LINES[bot.id]?.[event] ?? [];
  const base =
    event === "opening"
      ? [bot.chatter.opening, ...custom, ...SHARED_LINES.opening]
      : event === "botCapture"
        ? [bot.chatter.capture, ...custom, ...SHARED_LINES.botCapture]
        : event === "playerCapture"
          ? [bot.chatter.blundered, ...custom, ...SHARED_LINES.playerCapture]
          : [...custom, ...SHARED_LINES[event]];

  const fresh = base.filter((l) => l && !used.has(l));
  const pool = fresh.length > 0 ? fresh : base;
  const chosen =
    pool[Math.floor(Math.random() * pool.length)] ?? bot.chatter.opening;
  used.add(chosen);
  return chosen;
}
