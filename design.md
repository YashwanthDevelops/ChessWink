# ChessWink design system and reference study

> **Primary Reference:** Observed live on MuMu Android Player (`com.taketaketake.mate`, `900×1600 px`, `320 dpi` = `450×800 dp`) across Home, Play Hub, Bot Resume Modal, Active Game Board, Board Settings Bottom Sheet, Games List, and Live Coach Mode.
> The first section records the reference app. Section 2 describes the ChessWink design rules.

---

## Part 1 — Observed Design Scheme: Take Take Take (Actual Mobile Screens)

> **Labeling note:** Pixel colors below marked **[sampled]** were read directly from `adb screencap` PNGs. Typography sizes, corner radii, and frame durations marked **[estimated]** were measured from UI hierarchy bounds (`320 dpi`, `2 px = 1 dp`) and 20 fps (`50 ms/frame`) `screenrecord` extractions.

### 1.1 Color Palette (Observed)
| Role | Observed Value | Provenance | Notes |
| :--- | :--- | :--- | :--- |
| Global App Canvas (Home / Play / Games) | `#111111` | **[sampled]** | Matte near-black; zero texture or gradients |
| Primary Card Surface (Home / Play) | `#222222` / `#222224` | **[sampled]** | Elevated charcoal with no harsh outer stroke |
| Nested Control / Input Surface | `#313131` / `#383838` | **[sampled]** | Time control button, active bottom-nav pill |
| Floating Nav Dock Shell | `#222222` | **[sampled]** | Full pill floating cleanly above bottom inset |
| Primary Brand CTA (`PLAY` / `Start`) | `#5F04FF` → `#6741FF` | **[sampled]** | Saturated violet accent (Take Take Take brand) |
| Active Game Screen Canvas | `#180B3D` / `#170B3D` | **[sampled]** | Deep hue-tinted full-bleed backdrop matching board theme |
| Coach Screen Canvas | `#100B1E` | **[sampled]** | Even darker purple-obsidian for conversational focus |
| Bottom Sheet Surface (Board Settings) | `#211D3B` | **[sampled]** | Tinted to match active game canvas; `#322F4C` 1px hairline dividers |
| Coach Bubble Surface | `#1F1636` | **[sampled]** | Active bubble adds crisp `#B3B5FF` 1px luminous border |
| User Move Pill (Coach Mode) | `#C5C8FF` | **[sampled]** | High-contrast pastel pill aligned right |
| Goal / Streak Green | `#17D674` | **[estimated]** | Vibrant emerald used sparingly for progress rings & streak counts |
| Ambient Card Corner Wash | ~10–14% radial tint | **[estimated]** | Play Hub cards bleed a soft radial color behind bottom-right glyphs |

### 1.2 Typography & Spacing (Observed)
- **Typeface:** Clean geometric/humanist sans-serif (**[estimated]** custom geometric grotesque, medium/semibold/bold weights, crisp tight headlines, tabular numbers for scores/clocks).
- **Scale (`2 px = 1 dp` at `320 dpi`):**
  - Top bar title (`Play`, `Games`): ~`20–22 dp` bold **[estimated from 47px bounds]**
  - Section headers (`Your games`, `For you`, `Board settings`): ~`20–22 dp` bold **[estimated from 50–60px bounds]**
  - Card titles (`Puzzles`, `Coach`, `Bots`, `Friends`, `Zen mode`): ~`17–18 dp` semibold **[estimated from 39–44px bounds]**
  - Body / subtitles (`Rating: 900?`, Coach bubbles): ~`14–15 dp` regular/medium, comfortable ~`1.4` line-height **[estimated]**
  - Nav labels (`Home`, `Feed`, `Community`, `You`): ~`11–12 dp` medium **[estimated]**
- **Spacing Rhythm:**
  - Outer horizontal gutter on Home / Play: `12–16 dp` (`24–32 px`) **[sampled from bounds]**.
  - Inner card padding: `16 dp` (`32 px`) on standard cards, `24 dp` (`48 px`) on bottom sheets **[sampled]**.
  - Grid gap between Play Hub cards: `12 dp` (`24 px`) **[sampled]**.

### 1.3 Card Shapes & Navigation
- **Generous radii:** Standard cards ~`20–24 dp` **[estimated]**; Bottom sheets ~`28–32 dp` top-left/top-right corners **[estimated]**; Pills `9999px` (`PLAY` centerpiece is a rounded square ~`18 dp`).
- **Floating Bottom Pill Navigation:** Hovering pill dock with 5 slots (`Home · Feed · [PLAY] · Community · You`). **Completely absent during active gameplay** so the board owns 100% of the screen.
- **No boxed player strips on the game screen:** Opponent and player strips sit directly on the tinted canvas with zero border boxes around them.

### 1.4 How the Board Fits on Screen (Crucial Measurement)
- **Active Bot Game (`900×1600 px` / `450×800 dp`):**
  - **Board width:** Exact `900×900 px` (`100%` viewport width, **full-bleed edge-to-edge**, `0 dp` horizontal padding!) **[sampled]**.
  - **Board vertical position:** `y = 304..1203 px` (`152..602 dp`) — anchored slightly above dead center so top header (`0..80 dp`) + opponent strip (`80..152 dp`) sit snugly above, and player strip (`602..675 dp`) + bottom icon controls (`739..787 dp`) breathe effortlessly below **[sampled]**.
- **Coach Mode (`900×1600 px`):**
  - Board sits higher (`y ≈ 78..500 dp`, slight `12 dp` horizontal inset + subtle `8 dp` corner radius) to open a generous conversational stream zone underneath for move pills, Coach bubbles, and 4 circular action buttons (`Undo · Hint · < · >`).

### 1.5 Animation Choreography (Measured at 20 fps / 50 ms frames)

| Interaction | Duration (Measured / Est.) | What Stays Anchored | What Moves First | How It Settles |
| :--- | :--- | :--- | :--- | :--- |
| **1. Tap `PLAY` → Play Hub** | ~`250 ms` **[estimated from 5 frames]** | Home screen stays stationary behind | Play sheet sweeps straight up from bottom edge while floating dock tucks behind | Fast ease-out deceleration; **zero bounce/overshoot** |
| **2. Tap Piece → Legal Indicators** | ~`50–80 ms` **[estimated]** | Everything outside selected square | Selected square tint lights immediately; quiet dots (`~26%` square) & capture rings appear crisp | Instantaneous snap — feels responsive with zero lag |
| **3. Piece Move / Capture Glide** *(watched twice)* | ~`120–150 ms` **[measured 3 frames @ 20 fps]** | Entire board, headers, player bars, controls | Legal dots vanish immediately; origin/dest highlight begins cross-fade while piece glides in a straight line; captured piece fades *underneath* arriving attacker | Crisp, decisive ease-out settle (`cubic-bezier(0.22, 1, 0.36, 1)`); **zero rubbery wobble** |
| **4. Bot Reply & Avatar Reaction** | Pause ~`700–900 ms`, glide ~`150 ms`, avatar ~`250 ms` **[estimated]** | Board and player strip | Bot avatar blinks (`--`) right after player lands; after pause, bot glides reply piece, avatar pinches/expresses, speech pill cross-fades | Calm staggered beats — feels alive without ever rushing |
| **5. Bottom Sheet Rise (Board Settings)** | ~`350–400 ms` **[measured 7–8 frames @ 20 fps]** | **Entire board & bars stay 100% locked** (zero shift/resize) | Dark backdrop scrim begins fading in (`0 ms`), followed ~`50 ms` later by rounded-top sheet rising from bottom | Smooth exponential ease-out settle; zero spring wobble |
| **6. Coach Mode Live Move Feedback** | Multi-beat (~`850 ms` cascade) **[measured]** | **Board stays 100% anchored** | 1) Piece glides (`0–150 ms`) → 2) Right-aligned move pill slides up with brief rim glow (`+100 ms`) → 3) Thinking dots appear (`+250 ms`) → 4) Rounded-square on-board badge (`👍`) pops on destination square **simultaneously** with Coach bubble expanding + text reveal (`+400 ms`) | Each beat resolves cleanly before the next; zero layout jump |
| **7. Game Summary Timeline Scrub (`!!` / `??`)** | ~`150–200 ms` per scrub **[measured f8–f11 & f44–f47]** | Board frame & header stay anchored | Tapping a `!!` or `??` peak on the eval graph slides the vertical scrubber, scales that badge up (`~1.3×`), flashes the moved squares in semantic color (cyan for `!!`, crimson-pink for `??`), then draws tactical rays / refutation arrow + pops the corner badge | Snappy, high-contrast semantic reveal; unmistakable per-move identity |

### 1.6 Observed Game Summary Architecture (Take Take Take)
- **Pinned Interactive Eval Timeline:** Continuous curve with color-coded move dots and interactive rounded-square `!!` (teal `#14B8A6`) & `??` (crimson `#DC3B24`) badges anchored directly on key peaks/troughs.
- **Medals Strip:** Horizontal row of dark rounded-`20dp` reward tiles (*Brilliant Move*, *Never Resign*, *Comeback*).
- **6-Column Move Quality Card:** Single rounded-`24dp` card displaying `!!`, `!`, `👍`, `👎`, `?`, `??` rounded-square icons with bold tabular counts underneath.
- **Game Accuracy Card:** Overall accuracy % header + hairline divider + **Opening / Middlegame / Endgame** horizontal progress bars.

### 1.7 Tempo Per-Move Signature Microanimations (Every Classification Distinct)
- **Brilliant `!!`:** Cyan square flash + expanding radial halo ring + 4 diagonal sparkle rays + crisp spring pop `!!` badge + 3-note harmonic shimmer.
- **Great `!`:** Electric-sky expanding focus ring + vertical crisp snap `!` badge + 2-note chime.
- **Best `★`:** Tournament-emerald square sheen + gentle star rotation settle + clean wood-chime.
- **Book `B`:** Calm, understated warm-bronze fade-in (zero distraction during opening theory).
- **Good `✓`:** Clean quiet sage pop settle.
- **Inaccuracy `?!`:** Warm-amber badge pop with playful tilt (`-8° → +7° → 0°`).
- **Mistake `?`:** Tangy-orange downward dip + subtle warning settle.
- **Blunder `??`:** Crimson square impact flash + sharp horizontal micro-tremor (`-5px → +5px → 0`) + muted low thump.
- **Miss `×`:** Soft rose-coral dashed ring pulse + subtle fade-shake.

---

## Part 2 — ChessWink design rules

### Color and type

Use a charcoal canvas (`#111111`), raised graphite surfaces (`#222222`) and violet primary actions (`#6741FF`). Keep these colors stable across board changes. Use Plus Jakarta Sans for the interface and JetBrains Mono for clocks and move notation.

Classic green is the default board, with cream `#EBECD0` and green `#739552` squares. Offer Violet, Slate and Walnut alongside it. A player can choose Modern, Classic, Bold or Minimal pieces independently. Keep the preview, saved position and live board consistent.

### Navigation and hierarchy

- At desktop widths show a single rail. Pair the board with a task panel or move history. Keep opponent identity, turn and remaining time close to the position.
- On phones use one compact header and reserve space for bottom navigation. Put the active game and Resume above goals. With no game in progress, lead with a playable daily puzzle.
- During a game show only the match header and controls. Anchor the board when switching between Focus and Coach. Use both columns on short landscape screens.
- Label the player's move separately from the bot reply. Keep phase estimates empty when there is no data.

### Motion and interaction

- Slide a piece straight to its destination in 150 ms at standard speed or 85 ms on Fast. Track drags directly. Show destinations and a visible keyboard focus ring.
- Open a completed match on the final position. On phones enlarge the board once when replay begins. Keep the timeline and previous, replay and next controls in reach.
- Use move symbols alongside color. Limit celebrations to important replay moments. Respect the system motion preference and the in-app Reduced setting.
- Test with keyboard, pointer and touch layouts. Check the home, in-game and review screens at 360 × 740, 540 × 934, 844 × 390 and 1440 × 900.
