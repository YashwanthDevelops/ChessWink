export type EmoteId =
  | "laugh"
  | "thumbsup"
  | "cry"
  | "angry"
  | "wow"
  | "sweat"
  | "think"
  | "crown";

interface AnimatedEmoteMeta {
  id: EmoteId;
  payload: `emote:${EmoteId}`;
  label: string;
  caption: string;
  ariaLabel: string;
}

export const ANIMATED_EMOTES: readonly AnimatedEmoteMeta[] = [
  {
    id: "laugh",
    payload: "emote:laugh",
    label: "Laughing King",
    caption: "Haha!",
    ariaLabel: "Send laughing king reaction",
  },
  {
    id: "thumbsup",
    payload: "emote:thumbsup",
    label: "Thumbs Up King",
    caption: "Nice!",
    ariaLabel: "Send thumbs up king reaction",
  },
  {
    id: "cry",
    payload: "emote:cry",
    label: "Crying King",
    caption: "Oh no!",
    ariaLabel: "Send crying king reaction",
  },
  {
    id: "angry",
    payload: "emote:angry",
    label: "Angry King",
    caption: "Grrr!",
    ariaLabel: "Send angry king reaction",
  },
  {
    id: "wow",
    payload: "emote:wow",
    label: "Shocked King",
    caption: "Whoa!",
    ariaLabel: "Send shocked king reaction",
  },
  {
    id: "sweat",
    payload: "emote:sweat",
    label: "Nervous King",
    caption: "Phew!",
    ariaLabel: "Send nervous sweating king reaction",
  },
  {
    id: "think",
    payload: "emote:think",
    label: "Thinking King",
    caption: "Hmm…",
    ariaLabel: "Send thinking king reaction",
  },
  {
    id: "crown",
    payload: "emote:crown",
    label: "Cool Crown King",
    caption: "GG!",
    ariaLabel: "Send cool sunglasses king reaction",
  },
] as const;

export const QUICK_TAUNTS = [
  "Good luck!",
  "Nice move!",
  "Oops!",
  "GG",
  "Rematch?",
] as const;

export const ALLOWED_EMOTES = new Set<string>([
  ...QUICK_TAUNTS,
  ...ANIMATED_EMOTES.map((e) => e.payload),
]);

const EMOTE_BY_PAYLOAD = new Map<string, AnimatedEmoteMeta>(
  ANIMATED_EMOTES.map((e) => [e.payload, e]),
);

export const EMOTE_DISPLAY_MS = 2650;
export const EMOTE_MIN_GAP_MS = 1000;
export const EMOTE_BURST_WINDOW_MS = 10_000;
export const EMOTE_BURST_LIMIT = 4;
export const EMOTE_BURST_COOLDOWN_MS = 4000;
export const EMOTE_STALE_MS = 5000;

type ParsedEmote =
  | { kind: "animated"; meta: AnimatedEmoteMeta }
  | { kind: "text"; text: string };

export function parseEmoteText(raw: string): ParsedEmote | null {
  if (!ALLOWED_EMOTES.has(raw)) return null;
  const meta = EMOTE_BY_PAYLOAD.get(raw);
  if (meta) return { kind: "animated", meta };
  return { kind: "text", text: raw };
}
