# Tempo — Design Study & Locked Design System

> **Primary Reference:** Observed live on MuMu Android Player (`com.taketaketake.mate`, `900×1600 px`, `320 dpi` = `450×800 dp`) across Home, Play Hub, Bot Resume Modal, Active Game Board, Board Settings Bottom Sheet, Games List, and Live Coach Mode.
> **Identity Goal:** Capture Take Take Take's calm, zero-distraction mobile clarity and crisp, anchored-board motion choreography while establishing **Tempo's own visual identity** anchored around the **Tournament Sage** board.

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

## Part 2 — Tempo's Own Visual Identity (Locked Tokens)

Tempo adopts Take Take Take's **calm zero-distraction layout, anchored edge-to-edge board, unboxed player strips, conversational Coach bubbles, rounded-square on-board badges, and critically-damped ease-out settles** — with **Tempo's own distinct forest-obsidian & Tournament Sage identity** (never cloning Take Take Take's purple/violet).

### 2.1 Color System (OKLCH — Forest-Obsidian × Tournament Sage)
- **App Canvas (Hub / Nav):** `#0E1110` (`oklch(0.155 0.005 155)`) — neutral matte charcoal-slate.
- **Active Arena Canvas (Full-Bleed Backdrop):** `#0D1511` (`oklch(0.175 0.018 152)`) — whisper-deep pine-obsidian that harmonizes natively with the Tournament Sage board the way Take Take Take's `#180B3D` harmonizes with its violet board!
- **Elevated Surface / Bottom Sheet:** `#15201A` (`oklch(0.225 0.020 152)`) with `1px` subtle dividers `oklch(1 0 0 / 0.08)`.
- **Coach Bubble Surface:** `#192720` (`oklch(0.255 0.022 152)`); active bubble luminous rim `oklch(0.74 0.14 142 / 0.65)`.
- **User Move Pill:** `#D9F3DF` (`oklch(0.93 0.045 145)`) with deep forest ink `#0E1D13`.
- **Primary Brand Accent (Tournament Emerald):** `#53B85B` (`oklch(0.70 0.16 142)`), lip `#38893E` (`oklch(0.51 0.13 142)`).
- **Default Board — Tournament Sage (Locked):**
  - Light square: `#EBECD0` (`oklch(0.935 0.032 106)`)
  - Dark square: `#739552` (`oklch(0.615 0.105 134)`)
  - Last move tint: warm sunlit lime `oklch(0.89 0.15 104 / 0.56)`
  - Selected square: crisp luminous sage `oklch(0.84 0.16 122 / 0.62)`
- **Move Classification Badges (Rounded-Square `8px` radius on board, Take Take Take silhouette + Chess.com semantics):**
  - Brilliant `!!`: `oklch(0.77 0.145 196)` · Great `!`: `oklch(0.71 0.145 242)` · Best `★`: `oklch(0.73 0.165 136)` · Book `B`: `oklch(0.72 0.085 74)` · Good `✓`: `oklch(0.70 0.105 142)` · Inaccuracy `?!`: `oklch(0.82 0.15 86)` · Mistake `?`: `oklch(0.72 0.165 54)` · Blunder `??`: `oklch(0.62 0.21 26)`.

### 2.2 Motion Tokens (Calibrated to Take Take Take Observations)
- **Piece Glide:** `150 ms`, `cubic-bezier(0.22, 1, 0.36, 1)` (fast straight glide, crisp stop, zero wobble — captured piece cross-fades cleanly underneath!).
- **Selection Dots:** `80 ms` snappy fade-scale.
- **On-Board Move Badge Pop:** `220 ms` crisp spring (`stiffness: 560, damping: 28, mass: 0.7`) on destination square top-right corner, delayed `+120 ms` after piece lands (Coach mode only).
- **Focus ↔ Coach Transition:** **Board stays 100% anchored.** Razor-thin `5px` horizontal Eval Bar smoothly unveils along the board's top edge (`200 ms`), Coach speech bubble glides gently into the below-board zone (`240 ms`), and the Match Summary bottom sheet rises cleanly (`340 ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) over a soft dark scrim (`200 ms`) with zero bounce.
- **Tiered Reduced Motion:** `prefers-reduced-motion: reduce` keeps essential orientation cues (`120 ms` cross-fades, focus rings, color feedback) while removing glide displacement and halo bursts.
