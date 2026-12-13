<div align="center">

<a href="https://chesswink.onrender.com">
  <img src="src/app/icon.svg" alt="ChessWink" width="72" height="72" />
</a>

# ChessWink

Play chess against human-like Maia 3 and Stockfish 19 bots or friends, train rated tactics and endgames, and review every move for free with no account required.

<p>
  <a href="https://chesswink.onrender.com"><strong>Live App</strong></a> ·
  <a href="#capabilities">Capabilities</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#deployment">Deployment</a> ·
  <a href="#android-app">Android App</a> ·
  <a href="./design.md">Design System</a>
</p>

<p>
  <a href="https://chesswink.onrender.com">
    <img src="https://img.shields.io/badge/Live%20Demo-chesswink.onrender.com-6741FF?style=for-the-badge&logo=render&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Stockfish-19%20WASM-23D77B?style=for-the-badge" alt="Stockfish 19 WASM" />
  <img src="https://img.shields.io/badge/Maia%203-ONNX%20Neural%20Net-8E7BFF?style=for-the-badge" alt="Maia 3 ONNX" />
</p>

</div>

---

## Capabilities

| Area | Details |
| :--- | :--- |
| **Focus & Coach Modes** | Switch mid-game without resetting the board. **Focus** keeps the interface minimal; **Coach** enables live Stockfish 19 evaluation, advantage timeline, move-quality badges, hints, undo, and optional hanging-piece threat alerts. |
| **Human-Like Bots (250–2250 ELO)** | Nine opponents powered by **Maia 3 (Chessformer ONNX)** for natural human play (`250–1950`) and **Stockfish 19** (`2250`), backed by a curated opening book, variable think-time pacing, and reactive avatars. |
| **Zero-Login Friend Matches** | Create a 6-character invite code or shareable link with no sign-up. Includes optimistic piece animations, premoves, RTT lag compensation, custom time odds, `+15s` time gifts, quick emotes, private room chat, spectator mode, and instant rematches. |
| **Full-Game Review** | Move-by-move walkthrough, split-area advantage graph, **Opening / Middlegame / Endgame** accuracy, blunder-aware **Game Rating**, multi-move **Show best** playback, **Retry Mistakes** with optional hints and verified alternatives, **PGN Import**, and PGN/FEN export. Accuracy and rating appear once a player has at least 8 non-book decisions. |
| **Puzzles & Endgame Drills** | 100+ adaptive White and Black tactical puzzles with personal rating, 3-minute / 3-lives **Puzzle Rush**, theme filters, and 6 live **Endgame Drills** defended by Stockfish 19 (Two-Rook Ladder, Q+K, R+K, Opposition, Outside Passer, Lucena Bridge). |
| **Board & Accessibility** | Four board palettes (**Classic Green**, **Violet**, **Slate**, **Walnut**), four piece sets (**Modern**, **Classic**, **Bold**, **Minimal**), L-shaped knight arrows, right-click square marks and colored arrows, procedural Web Audio sound effects, Zen Mode, reduced-motion support, and full keyboard play. |

---

## Architecture

All chess AI inference runs directly on the client via WebAssembly and Web Workers, eliminating server GPU costs and external API keys.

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
    API["Next.js Route Handlers (/api/rooms, /api/ready)"]
    SSE["Server-Sent Events (/stream)"]
    SQLite["node:sqlite (WAL Mode)"]
    API <--> SQLite
    SSE <--> SQLite
  end

  UI <-->|"Optimistic Moves + RTT Comp"| API
  SSE -->|"Live Board, Clocks & Emotes"| UI
```

### Engine Allocation

| Workload | Engine | Notes |
| :--- | :--- | :--- |
| **Bots `250–1950 ELO`** | **Maia 3 (`5m` ONNX)** + Opening Book | Conditioned on target ELO and recent board history (`priorFens`) for human-like play. |
| **Master Bot (`2250 ELO`)** | **Stockfish 19 Lite WASM** (`UCI_LimitStrength`) | Calibrated `UCI_Elo` with realistic think-time pacing. |
| **Game Review, Hints & Endgames** | **Stockfish 19 Lite WASM** (`MultiPV 2`, `Threads 2–4`) | Depth 12–15 multi-threaded evaluation cached in IndexedDB. Automatically falls back to single-threaded WASM when cross-origin isolation is unavailable. |

## Tech Stack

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

Open `http://localhost:3000` in your browser.

### Verification Commands

```bash
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint (--max-warnings 0)
pnpm test        # Automated suite (engines, reviews, puzzles, rooms, clocks, cold-start, mobile)
pnpm build       # Production Next.js build
```

### PGN Import & Review

Navigate to **Games -> Import PGN**, paste a PGN, and choose your side (White or Black). Standard games and custom-FEN fragments are supported. Games without a final result remain marked as in progress; imported games are stored locally for review without affecting activity totals, streaks, or bot crowns. Verified mistakes and blunders can be retried directly from the preceding position.

---

## Deployment

### Option 1: Render Free Web Service (Blueprint)

This repository includes [`render.yaml`](./render.yaml) and [`Dockerfile`](./Dockerfile) pre-configured for Render's Free Web Service (Node 22 Alpine, standalone Next.js output, SSE streaming, and COOP/COEP headers):

1. Open [dashboard.render.com](https://dashboard.render.com), select **New + -> Blueprint**.
2. Connect the `ChessWink` repository and click **Apply**.
3. Render builds the container and serves the HTTPS application automatically.

#### Branded Cold-Start Launcher (`public/start` as a Render Static Site)

Render Free Web Services spin down after inactivity. When a sleeping web service is requested directly, Render's edge proxy serves its own platform loading page before the application container starts; web-service code cannot override that response on a first visit.

ChessWink addresses this in two layers:

- **Returning visitors (automatic):** After the first production visit, [`public/sw.js`](./public/sw.js) caches [`public/start/index.html`](./public/start/index.html) and replaces unmarked wake HTML (as well as slow or offline navigations) on app routes, polling [`/api/ready`](./src/app/api/ready/route.ts) and resuming the exact URL once awake.
- **First-time visitors (static entry site):** Deploy `public/start` as a separate free **Render Static Site** (static sites do not spin down):
  1. Open [dashboard.render.com](https://dashboard.render.com), select **New + -> Static Site**.
  2. Connect the `ChessWink` repository on branch `main`.
  3. Leave **Build Command** empty.
  4. Set **Publish Directory** to `public/start` and click **Create Static Site**.
  5. If the web service runs on a hostname other than `https://chesswink.onrender.com`, update `APP_ORIGIN` and the `<noscript>` link in [`public/start/index.html`](./public/start/index.html). Deep links are supported via `?to=/games` (or any relative app path).

### Option 2: Self-Host with Docker

```bash
docker build -t chesswink .
docker run -p 3000:3000 -e CHESSWINK_ROOM_DIR=/tmp/chesswink chesswink
```

> **Note on Friend Rooms:** Multiplayer rooms rely on `node:sqlite` (WAL mode) and Server-Sent Events (`/api/rooms/[code]/stream`). Route all room traffic to a single persistent Node instance with a writable `CHESSWINK_ROOM_DIR`. Inactive rooms expire automatically after 7 days.

---

## Android App

ChessWink includes an offline-first **Capacitor Android** project ([`capacitor.config.ts`](./capacitor.config.ts), `android/`) wrapping the mobile web UI with native haptics, hardware back-button handling, obsidian `#141416` status bar and splash screen theming, and locally bundled Maia 3 and Stockfish 19 engines. Bots, puzzles, endgame drills, and game reviews run completely offline; **Play with Friend** rooms connect to `https://chesswink.onrender.com`.

### Build an APK via GitHub Actions

No local Android SDK is required:

1. Open **Actions -> Build Android APK** in the GitHub repository.
2. Click **Run workflow**.
3. Download the `ChessWink-android-debug` artifact (`app-debug.apk`).

### Build Locally with Android Studio

```bash
pnpm mobile:sync       # Exports offline static bundle to ./out and syncs into ./android
npx cap open android   # Opens ./android in Android Studio (Run or Build -> Build APK)
```

---

## Controls & Accessibility

- **Move pieces:** Click or tap two squares, drag and drop, or queue premoves while waiting for your opponent.
- **Arrows & highlights:** Right-click drag to draw arrows (knight vectors automatically draw L-shaped arrows); right-click a square to highlight it. Hold `Shift` (red), `Ctrl`/`Cmd` (blue), or `Alt` (green) for colored arrows.
- **Keyboard play:** Focus the board, navigate with `Arrow` keys, select/place with `Enter` or `Space`, and cancel with `Escape`.
- **Motion & Privacy:** Honors OS `prefers-reduced-motion`, in-app `Reduced` speed, and **Zen Mode**. Game history (last 40 games) and preferences remain stored locally on the device.

---

## Project Structure

```text
├── .github/workflows/       # Android APK build workflow
├── android/                 # Capacitor Android native project
├── public/
│   ├── maia/                # Self-hosted Maia 3 (5m) ONNX weights
│   ├── ort/                 # Self-hosted ONNX Runtime Web WASM
│   ├── start/               # Standalone cold-start launcher (Render Static Site)
│   ├── stockfish/           # Stockfish 19 Lite (multi-threaded + single-threaded WASM)
│   └── sw.js                # Narrow cold-start service worker for returning visitors
├── scripts/
│   └── build-mobile.mjs     # Offline static export pipeline for Capacitor
├── src/
│   ├── app/                 # App Router pages (/, /bots, /puzzles, /friends, /games, /play)
│   │   └── api/             # Multiplayer rooms (/api/rooms) and readiness probe (/api/ready)
│   ├── components/
│   │   ├── chess/           # TempoBoard, ChessPiece, BotAvatar, StaticMiniBoard
│   │   ├── play/            # SummaryReviewPanel, FriendRoomView, Tactic, EndgameDrills
│   │   ├── shell/           # Persistent AppShell, PlayModal, Settings, ChessWinkLoading
│   │   └── ui/              # ClassificationIcon, ClockPill, MoveBadge, Sheet
│   ├── engine/              # maiaBridge, stockfishBridge, openingBook, reviewEngine, cache
│   ├── lib/                 # tokens, puzzles, endgames, roomStore, api, cors, native, sound
│   └── store/               # Persisted Zustand state
├── tests/                   # Node test suite
├── capacitor.config.ts      # Capacitor mobile configuration
├── design.md                # ChessWink Design System specification
├── Dockerfile               # Node 22 Alpine standalone container
└── render.yaml              # Render Free Blueprint configuration
```

---

## Design System

Visual tokens, board palettes, typography, move-classification iconography, motion tiers, and responsive specifications are documented in [`design.md`](./design.md).

---

## Credits & Licenses

- **Stockfish 19** (`stockfish.js`) — licensed under **GPL-3.0**.
- **Maia 3 / Chessformer** (`maia3-js` and CSSLab) — human-like neural chess modeling.
- **`chess.js`** and **Phosphor Icons** — move validation and iconography.
