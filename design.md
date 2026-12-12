# ChessWink Design System

> **Brand Identity:** A calm, high-craft dark chess interface built around tactile board clarity, expressive micro-motion, and zero-distraction gameplay across desktop and mobile.

---

## 1. Design Principles

1. **Board First, Chrome Second:** During active play, navigation disappears and the 8×8 board anchors the viewport. Controls, clocks, and coaching stay compact and peripheral.
2. **Focus vs. Coach Parity:** Players can switch seamlessly between **Focus Mode** (clean, unassisted play) and **Coach Mode** (live evaluation bar, advantage graph, move badges, hints, and hanging-piece threat alerts) without shifting or resetting the board.
3. **Calm Surfaces, Semantic Color:** Neutral obsidian and charcoal surfaces keep the eye on the pieces; color is reserved for primary actions (`#6741FF`), streaks (`#23D77B`), and the 9 move-quality classifications.
4. **Decisive, Accessible Motion:** Every piece glide, badge pop, and panel reveal uses crisp ease-out or spring physics, and honors both OS `prefers-reduced-motion` and the in-app `Reduced` speed setting.
5. **Scrollbar-Free Rhythm:** Native scrollbars are suppressed globally while preserving smooth wheel/touch scrolling and intentional viewport framing.

---

## 2. Color System

### 2.1 Core UI Surfaces & Accents

| Token / Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| App Canvas | `#141416` | Global dark background across all routes |
| Primary Card / Panel | `#212123` | Panels, bot setup cards, puzzle lessons, game history rows |
| Recessed Input / Well | `#161618` / `#17171B` | Text inputs, time-control tiles, eval graph card, bot speech bubble |
| Hairline Border | `rgba(255, 255, 255, 0.065)` | Subtle elevation separation without harsh strokes |
| Primary Accent (`--accent-primary`) | `#6741FF` | Primary CTAs (`Play`, `Start`, `Resume`), active tab/pill highlights |
| Streak & Success (`--accent-streak`) | `#23D77B` / `#17D674` | Daily streaks, live connection indicator, positive rating deltas |
| Primary Ink | `#FFFFFF` | Headings, active labels, clocks, SAN move notation |
| Muted Ink (`--muted`) | `#A6A5B4` / `#BCBCC6` | Subtitles, coach commentary, secondary metadata |

### 2.2 Board Palettes

Players choose their board palette independently of UI chrome; all surfaces stay dark and cohesive.

| Theme | Light Square | Dark Square | Character |
| :--- | :--- | :--- | :--- |
| **Classic Green** *(default)* | `#EBECD0` | `#739552` | Tournament alabaster & eucalyptus |
| **Violet** | `#ADAFE0` | `#5C44D9` | Signature lavender & indigo |
| **Architectural Slate** | `#DEE3E8` | `#667F94` | Cool mineral grey & chalk |
| **Classic Walnut** | `#F0D9B5` | `#9B6D47` | Warm tournament wood & ivory |

### 2.3 Interactive Board Overlays

| State | Visual Treatment |
| :--- | :--- |
| Last Move Highlight | Translucent semantic tint on origin & destination squares |
| Selected / Hint Square | Luminous ring + warm selection wash |
| Legal Quiet Move | Centered `28%` square-width dot |
| Legal Capture Target | Crisp `88%` outer capture ring |
| Premove Queue | Translucent crimson fill (`rgba(235, 92, 118, 0.42)`) + inset rim |
| Hanging Piece Threat *(Coach)* | Inset coral-orange alert glow (`rgba(242, 118, 82, 0.88)`) |
| Right-Click Arrows & Marks | Translucent amber (default), red (`Shift`), blue (`Ctrl`/`Cmd`), green (`Alt`) |

---

## 3. Typography

- **Interface Sans:** Self-hosted **Plus Jakarta Sans Variable** (`--font-sans`) — tight display tracking (`-0.02em`), confident bold headings, high legibility at small card sizes.
- **Technical Mono:** Self-hosted **JetBrains Mono Variable** (`--font-mono`) with `font-variant-numeric: tabular-nums` — used for clocks, centipawn evaluations, SAN move lists, ELO badges, room codes, and accuracy percentages.

| Role | Size | Weight | Font |
| :--- | :--- | :--- | :--- |
| Page Title (`h1`) | `clamp(24px, 3vw, 34px)` | `800` | Plus Jakarta Sans |
| Card / Section Heading (`h2`) | `clamp(20px, 2vw, 28px)` | `780` | Plus Jakarta Sans |
| Sub-section Label (`h3`) | `13–14px` | `700` | Plus Jakarta Sans |
| Body & Coach Notes | `14–15px` (`line-height: 1.55`) | `500` | Plus Jakarta Sans |
| Clocks, ELO, Eval, SAN | `12–18px` (`tabular-nums`) | `700–850` | JetBrains Mono |

---

## 4. Pieces & Board Geometry

### 4.1 Piece Styles
ChessWink supports four selectable vector piece styles (`Modern`, `Classic`, `Bold`, `Minimal`), sharing a consistent `96%` square-fill container so pieces remain bold and unmistakable on both mobile phones and desktop monitors:
- **Modern** *(default)*: Clean, bold contemporary vector silhouettes with crisp dark rims and soft drop shadows.
- **Classic**: Traditional Staunton tournament proportions with fine inner linework.
- **Bold**: High-contrast, extra-chunky silhouettes tuned for fast blitz recognition.
- **Minimal**: Streamlined geometric outlines with zero drop shadow.

### 4.2 Coordinates & Arrows
- **Corner Coordinates:** Rank numbers (`1–8`) sit top-right on the rightmost file; file letters (`a–h`) sit bottom-left on the bottom rank, color-matched to light/dark square contrast.
- **Smart Tactical Arrows:** Straight vectors draw rounded shafts with proportional arrowheads; knight moves (`|Δcol| = 1, |Δrow| = 2` or vice versa) automatically render as **L-shaped elbow arrows** traveling 2 squares along the longer axis before turning 1 square into the target.

---

## 5. Move Classification System & Micro-Motion

Every evaluated move is paired with a **custom vector SVG icon** inside a circular `40%`-square badge (`clamp(22px, 40%, 34px)`) with a `#151518` rim, positioned cleanly inside outer-rank/file boundaries so it never clips.

| Classification | Vector Icon | Accent Color | Signature Board Animation |
| :--- | :--- | :--- | :--- |
| **Brilliant** | `!!` | Cyan (`--move-brilliant`) | Square wash + expanding halo + 6 diagonal sparkle rays + spring pop |
| **Great** | `!` | Electric Blue (`--move-great`) | Concentric focus ring + upward snap pop |
| **Best** | 5-point Star | Emerald (`--move-best`) | Soft sheen + rotational star settle |
| **Book** | Open Book | Warm Bronze (`--move-book`) | Quiet spring settle (zero distraction in opening theory) |
| **Good** | Checkmark | Sage Green (`--move-good`) | Clean spring settle |
| **Inaccuracy** | `?!` | Warm Amber (`--move-inaccuracy`) | Playful rotational tilt (`-10° → +8° → -4° → 0°`) |
| **Mistake** | `?` | Tangy Orange (`--move-mistake`) | Vertical dip-and-settle |
| **Blunder** | `??` | Crimson (`--move-blunder`) | Crimson impact ring + horizontal micro-shake (`-6px → +6px → 0`) |
| **Miss** | Cross (`×`) | Rose Coral (`--move-miss`) | Dashed fading ring + subtle shake |

### Motion Speeds & Reduced-Motion Tiers
- **Piece Glide:** `150 ms` ease-out (`Standard`), `85 ms` (`Fast`), or instant opacity cross-fade (`Reduced`).
- **Drag Physics:** Pointer drags bind directly to GPU-accelerated `MotionValue` transforms (`0` React re-renders per frame) and drop cleanly with `0 ms` snap-in on release.
- **Optimistic Multiplayer:** Friend-match moves animate locally the instant you release a piece, confirming asynchronously with the server and rolling back only on rejection.

---

## 6. Layout & Navigation Architecture

### 6.1 Persistent Shell
A single persistent shell mounts once in the root layout so navigation between **Home (`/`)**, **Bots (`/bots`)**, **Puzzles (`/puzzles`)**, **Friends (`/friends`)**, and **Games (`/games`)** never remounts chrome:
- **Desktop (`> 900 px`):** Left navigation rail (`226 px`) with ChessWink brand emblem, primary `Play` launcher, 5 route links, and footer profile + settings trigger.
- **Mobile (`≤ 900 px`):** Compact top header (brand, streak counter, settings) and a floating bottom pill dock (`Home · Bots · [Play] · Friends · Games`) with safe-area bottom clearance.
- **Match & Review Routes (`/play`, `/play/[code]`, `/games?review=...`):** Full-bleed distraction-free canvas with no sidebar or bottom dock.

### 6.2 Core Component Patterns
- **Cards:** `22px` radius, `#212123` surface, `1px solid rgba(255, 255, 255, 0.065)` border.
- **Controls:** Segmented pill toggles (`.segments`), 4-column dark time-control grids (`.time-grid`, 2-column on phones), and rounded bottom/center sheets (`Sheet`) for Settings, Play Hub, PGN Import, and Onboarding.
- **Talking Bot Avatars:** Geometric color-coded bot emblems (`BotAvatar`) that animate dynamically across `idle`, `thinking` (scanning eyes + subtle pulse), `happy`, and `surprised` moods alongside contextual speech bubbles and a live engine badge (`Maia 3 · Human Neural Net` / `Stockfish 19 · N threads`).

### 6.3 Post-Match Game Review
- **Split-Area Advantage Graph:** Dual-tone white-vs-charcoal area chart (`0.00` dashed midline, clamped mate scores, glowing active-ply cursor dot, clickable critical-move markers, and live advantage badge).
- **Summary Header:** Side-by-side White vs. Black accuracy cards with ChessWink's blunder-aware **Game Rating** estimate, **Key Moments** jump chips, material-based **Opening / Middlegame / Endgame** accuracy bars, **Show Best Line** multi-move PV playback, **Retry Mistakes**, and **Copy PGN / Copy FEN**.

---

## 7. Accessibility & Responsive Targets

- **Keyboard Play:** Arrow keys traverse all 64 squares with a visible focus ring; `Enter` / `Space` selects and moves pieces; `Escape` cancels selection or premoves.
- **Screen Readers:** Live `aria-live="polite"` announcements for moves, checks, turn status, coaching notes, and bot chatter; every square announces coordinate, piece color/type, legal-destination status, and check state.
- **Verified Viewports:** Tested across desktop (`1280×800`, `1440×900`), mobile portrait (`360×740`, `390×844`), and mobile landscape (`844×390`).
