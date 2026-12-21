<div align="center">

<a href="https://chesswink.onrender.com">
  <img src="src/app/icon.svg" alt="ChessWink" width="76" height="76" />
</a>

<h1>ChessWink</h1>

<p>
  <strong>Play chess against human-like Maia 3 &amp; Stockfish 19 bots, challenge friends with zero sign-up, run live knockout brackets, and review every move for free.</strong>
</p>

<p>
  <a href="https://chesswink.onrender.com"><strong>Live App</strong></a> &nbsp;·&nbsp;
  <a href="#preview">Preview</a> &nbsp;·&nbsp;
  <a href="#capabilities">Capabilities</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#super-admin--247-keep-alive">Super Admin</a> &nbsp;·&nbsp;
  <a href="#android-app">Android App</a> &nbsp;·&nbsp;
  <a href="./CONTRIBUTING.md">Contributing</a>
</p>

<p>
  <a href="https://chesswink.onrender.com">
    <img src="https://img.shields.io/badge/Live%20App-chesswink.onrender.com-17D674?style=for-the-badge&logo=render&logoColor=071b10" alt="Live App" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-F5F5F7?style=for-the-badge" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Next.js-15-0B0B0F?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Stockfish-19%20WASM-17D674?style=for-the-badge&logoColor=071b10" alt="Stockfish 19 WASM" />
  <img src="https://img.shields.io/badge/Maia%203-ONNX%20Neural%20Net-6741FF?style=for-the-badge" alt="Maia 3 ONNX" />
  <img src="https://img.shields.io/badge/Android-Capacitor%209-119EFF?style=for-the-badge&logo=android&logoColor=white" alt="Android Capacitor" />
</p>

<br />

<a href="https://chesswink.onrender.com">
  <img src="docs/screenshots/desktop-play.png" alt="ChessWink live multiplayer match on desktop" width="100%" />
</a>

<sub><em>Live friend match — optimistic moves, RTT lag compensation, animated reactions, private chat, and shared post-game Stockfish 19 review.</em></sub>

</div>

---

## Preview

### Desktop Experience

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-tournament.png" alt="Football-style Knockout Tournament Bracket" width="100%" />
      <br />
      <sub><strong>Knockout Tournament Bracket</strong> — Share one lobby link, auto-allocate players when full, and track live qualification rounds to the Champion.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-home.png" alt="ChessWink Home & Daily Puzzle" width="100%" />
      <br />
      <sub><strong>Home &amp; Daily Puzzle</strong> — Instant tactical warm-up, daily streaks, weekly goals, and one-click match launch.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-bots.png" alt="Human-like Maia 3 and Stockfish 19 Bots" width="100%" />
      <br />
      <sub><strong>Human-Like Bots (250–2250 ELO)</strong> — Nine distinct opponents powered by client-side Maia 3 ONNX and Stockfish 19 with Focus or Coach mode.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-play.png" alt="Live Friend Match Board" width="100%" />
      <br />
      <sub><strong>Real-Time Friend Matches</strong> — Custom time controls &amp; time odds, premoves, +15s gifts, animated emotes, and pop-in draw offers.</sub>
    </td>
  </tr>
</table>

### Mobile & Android Experience

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-play.png" alt="ChessWink Mobile Live Match" width="250" />
      <br />
      <sub><strong>Live Board</strong><br />One-handed controls, clocks, chat &amp; emotes</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-home.png" alt="ChessWink Mobile Home" width="250" />
      <br />
      <sub><strong>Mobile Home</strong><br />Daily puzzle, streak &amp; floating bottom dock</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-analytics.png" alt="ChessWink Mobile Game Review & Analytics" width="250" />
      <br />
      <sub><strong>Game Review &amp; Analytics</strong><br />Stockfish 19 graph, accuracy &amp; Est. rating</sub>
    </td>
  </tr>
</table>
</div>

---

## Capabilities

| Area | Highlights |
| :--- | :--- |
| **Zero-Login Friend Matches** | Share a 6-character code or link. First-time players enter their name in a clean pop-up modal and play immediately with optimistic moves, premoves, RTT lag compensation, custom time odds, `+15s` gifts, **Clash Royale-style animated reactions**, private room chat, pop-in draw offers, Chess.com-style post-game summary modal, spectator mode, and 1-click rematches. |
| **Knockout Tournaments** | Create 4, 8, or 16-player knockout lobbies from `/admin` with a single shareable link (`/tournament/[code]`). Auto-allocates and starts when full (or starts early with BYEs), renders a **football-style knockout bracket** (`Quarter-Finals → Semi-Finals → Final → Champion`), seats players directly into their assigned matches, auto-advances winners, and supports tiebreak rematches. |
| **Shared Deterministic Game Review** | Both players in a friend game see **100% identical** accuracy, move classifications, advantage graph, and dual estimated ratings — powered by a deterministic single-threaded Stockfish 19 worker and first-writer-wins room review cache, plus **Show best**, **Retry Mistakes**, and **PGN Import/Export**. |
| **Focus & Coach Modes** | Switch mid-game without resetting the board. **Focus** keeps the board distraction-free; **Coach** unlocks live Stockfish 19 eval, advantage timeline, move-quality badges, hints, undo, and hanging-piece threat alerts. |
| **Human-Like Bots (250–2250 ELO)** | Nine opponents powered by **Maia 3 (Chessformer ONNX)** (`250–1950`) and **Stockfish 19** (`2250`) with a curated opening book, realistic think-time pacing, and reactive avatars — running 100% client-side. |
| **Puzzles & Endgame Drills** | 100+ adaptive White and Black tactics with personal rating, 3-minute / 3-lives **Puzzle Rush**, theme filters, and 6 live **Endgame Drills** defended by Stockfish 19. |
| **Super Admin Command Center** | Web-only password-protected `/admin` dashboard with live SSE/memory/uptime telemetry, room creation & moderation (clock grants, adjudicate winner/draw, chat inspect/clear, PGN copy), knockout tournament manager, global announcement banner, maintenance mode, SQLite backup/vacuum, live audit log, and 24/7 Keep-Alive ping monitor. |

---

## Architecture

All chess AI inference runs directly on the client via WebAssembly and Web Workers — zero server GPU costs and zero external API keys.

```mermaid
flowchart LR
  subgraph Client["Client (Browser or Capacitor Android WebView)"]
    UI["Next.js 15 + Motion UI"]
    Maia["Maia 3 Chessformer (ONNX Web)"]
    SF["Stockfish 19 Lite (WASM)"]
    IDB["IndexedDB Review Cache + LocalStorage"]
    UI -->|"Bots 250–1950"| Maia
    UI -->|"Master 2250, Hints, Review, Endgames"| SF
    UI <--> IDB
  end

  subgraph Server["Node 22 Server (Render / Docker)"]
    API["Route Handlers (/api/rooms, /api/tournaments, /api/admin, /api/ready)"]
    SSE["Server-Sent Events (/stream)"]
    SQLite["node:sqlite (WAL Mode)"]
    API <--> SQLite
    SSE <--> SQLite
  end

  UI <-->|"Optimistic Moves + RTT Comp"| API
  SSE -->|"Live Board, Clocks, Chat & Emotes"| UI
```

### Engine Allocation

| Workload | Engine | Notes |
| :--- | :--- | :--- |
| **Bots `250–1950 ELO`** | **Maia 3 (`5m` ONNX)** + Opening Book | Conditioned on target ELO and recent board history (`priorFens`) for natural human play. |
| **Master Bot (`2250 ELO`)** | **Stockfish 19 Lite WASM** (`UCI_LimitStrength`) | Calibrated `UCI_Elo` with realistic think-time pacing. |
| **Game Review, Hints & Endgames** | **Stockfish 19 Lite WASM** | Dedicated deterministic review worker (`Hash 16`, fixed depth) cached in IndexedDB + shared room review endpoint so both players always agree. |

### Tech Stack

<p>
  <img src="https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Motion-0055FF?style=flat-square&logo=framer&logoColor=white" alt="Motion" />
  <img src="https://img.shields.io/badge/Zustand-443E38?style=flat-square&logo=zustand&logoColor=white" alt="Zustand" />
  <img src="https://img.shields.io/badge/chess.js-739552?style=flat-square" alt="chess.js" />
  <img src="https://img.shields.io/badge/maia3--js-6741FF?style=flat-square" alt="maia3-js" />
  <img src="https://img.shields.io/badge/ONNX_Runtime_Web-005CED?style=flat-square&logo=onnx&logoColor=white" alt="ONNX Runtime Web" />
  <img src="https://img.shields.io/badge/Stockfish_19-17D674?style=flat-square" alt="Stockfish 19" />
  <img src="https://img.shields.io/badge/Capacitor_9-119EFF?style=flat-square&logo=capacitor&logoColor=white" alt="Capacitor 9" />
  <img src="https://img.shields.io/badge/Node_22_SQLite-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node 22 SQLite" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

---

## Quick Start

### Prerequisites

- **Node.js `22.13+`** (required for built-in `node:sqlite`)
- **pnpm** (`corepack enable`)

### Local Development

```bash
git clone https://github.com/YashwanthDevelops/ChessWink.git
cd ChessWink
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`.

### Verification Commands

```bash
pnpm typecheck     # TypeScript strict check
pnpm lint          # ESLint (--max-warnings 0)
pnpm test          # 88 automated tests (engines, reviews, rooms, tournaments, admin, mobile)
pnpm mobile:build  # Offline Capacitor static export (./out)
pnpm build         # Production Next.js build
```

---

## Super Admin & 24/7 Keep-Alive

### Unlocking `/admin`
The `/admin` command center is **web-only** (excluded from Capacitor mobile exports) and fails closed until configured:

1. Set `CHESSWINK_ADMIN_SECRET` (at least 8 characters) in **Render → Environment Variables** (or `.env.local` locally).
2. Visit `https://<your-render-url>/admin` and sign in with your secret (uses `HttpOnly` HMAC-SHA256 cookies and per-IP brute-force rate limiting).

### Keeping Render Free Awake 24/7
- **Included 5-minute GitHub Actions Ping**: Add `RENDER_APP_URL` (e.g. `https://chesswink.onrender.com`) in **GitHub → Settings → Secrets and variables → Actions → Variables**. [`.github/workflows/keep-alive.yml`](./.github/workflows/keep-alive.yml) pings `/api/ready` every 5 minutes.
- **Zero-jitter External Monitor**: Point **cron-job.org** or **UptimeRobot** at `https://chesswink.onrender.com/api/ready` every 5–10 minutes. Incoming pings appear live in `/admin` → **24/7 Keep-Alive**.

---

## Deployment

### Option 1: Render Web Service (Blueprint)

This repository includes [`render.yaml`](./render.yaml) and [`Dockerfile`](./Dockerfile) pre-configured for Render (Node 22 Alpine, standalone Next.js output, SSE streaming, and COOP/COEP headers):

1. Open [dashboard.render.com](https://dashboard.render.com), select **New + → Blueprint**.
2. Connect the `ChessWink` repository and click **Apply**.
3. Optionally add `CHESSWINK_ADMIN_SECRET` in **Environment** to enable `/admin`.

### Option 2: Self-Host with Docker

```bash
docker build -t chesswink .
docker run -p 3000:3000 \
  -e CHESSWINK_ROOM_DIR=/tmp/chesswink \
  -e CHESSWINK_ADMIN_SECRET=change-me-strong-pass \
  chesswink
```

> **Note:** Multiplayer rooms and tournaments use `node:sqlite` (WAL mode) and SSE (`/api/rooms/[code]/stream`). Route traffic to a single persistent Node instance with a writable `CHESSWINK_ROOM_DIR`.

---

## Android App

ChessWink ships an offline-first **Capacitor Android** project ([`capacitor.config.ts`](./capacitor.config.ts), `android/`) with native haptics, hardware back-button handling, obsidian `#141416` status bar & splash screen theming, and locally bundled Maia 3 + Stockfish 19 engines. Bots, puzzles, endgames, and game reviews run completely offline; **Play a Friend** connects to `https://chesswink.onrender.com`.

- **GitHub Actions APK**: Run **Actions → Build Android APK** and download `ChessWink-android-debug` (`app-debug.apk`).
- **Local Android Studio**:
  ```bash
  pnpm mobile:sync
  npx cap open android
  ```

---

## Controls & Accessibility

- **Move pieces:** Click/tap two squares, drag & drop, or queue premoves.
- **Arrows & highlights:** Right-click drag to draw arrows (knights draw L-shaped arrows); right-click a square to mark it. Hold `Shift` (red), `Ctrl`/`Cmd` (blue), or `Alt` (green) for colored arrows.
- **Keyboard play:** Navigate with `Arrow` keys, select/place with `Enter`/`Space`, cancel with `Escape`.
- **Motion & Privacy:** Honors OS `prefers-reduced-motion`, in-app `Reduced` speed, and **Zen Mode**.

---

## Project Structure

```text
├── .github/workflows/       # Android APK build & 5-min Render keep-alive workflows
├── android/                 # Capacitor Android native project
├── docs/screenshots/        # Desktop & mobile app screenshots
├── public/
│   ├── maia/                # Self-hosted Maia 3 (5m) ONNX weights
│   ├── ort/                 # Self-hosted ONNX Runtime Web WASM
│   ├── start/               # Standalone cold-start launcher (Render Static Site)
│   ├── stockfish/           # Stockfish 19 Lite (multi-threaded + single-threaded WASM)
│   └── sw.js                # Narrow cold-start service worker
├── scripts/
│   └── build-mobile.mjs     # Offline static export pipeline for Capacitor
├── src/
│   ├── app/                 # Pages (/, /bots, /puzzles, /friends, /games, /play, /tournament/[code], /admin)
│   │   └── api/             # Rooms, tournaments, admin, status, and readiness endpoints
│   ├── components/
│   │   ├── admin/           # 5-tab Super Admin command center
│   │   ├── chess/           # TempoBoard, ChessPiece, BotAvatar, StaticMiniBoard
│   │   ├── play/            # FriendRoomView, EmoteReactions, DrawOfferBanner, GameFinish, NamePromptModal, SummaryReviewPanel
│   │   ├── shell/           # AppShell, AnnouncementBanner, PlayModal, Settings, ChessWinkLoading
│   │   ├── tournament/      # TournamentBracket (lobby + football knockout bracket)
│   │   └── ui/              # ClassificationIcon, ClockPill, MoveBadge, Sheet
│   ├── engine/              # maiaBridge, stockfishBridge, openingBook, reviewEngine, cache
│   ├── lib/                 # roomStore, tournamentStore, serverAdmin, adminAuth, emotes, puzzles, endgames, sound
│   └── store/               # Persisted Zustand state
├── tests/                   # 88 automated Node tests
├── design.md                # ChessWink Design System specification
├── Dockerfile               # Node 22 Alpine standalone container
└── render.yaml              # Render Blueprint configuration
```

---

## Contributing

Contributions, bug reports, and feature ideas are welcome! Please read [`CONTRIBUTING.md`](./CONTRIBUTING.md) for local setup, verification commands, architecture notes, and PR guidelines.

---

## License & Credits

ChessWink's application source code is licensed under the **[MIT License](./LICENSE)**.

### Third-Party Components

- **Stockfish 19** (`public/stockfish/`, `stockfish.js`) — licensed separately under **GPL-3.0**.
- **Maia 3 / Chessformer** (`maia3-js` and CSSLab) — human-like neural chess modeling.
- **`chess.js`** (BSD-2-Clause) and **Phosphor Icons** (MIT) — move validation and iconography.
