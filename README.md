<div align="center">

<a href="https://chesswink.onrender.com">
  <img src="src/app/icon.svg" alt="ChessWink Logo" width="84" height="84" />
</a>

# ChessWink

**Play chess against human-like Maia 3 & Stockfish 19 bots or friends, train rated tactics & endgames, and review every move for free — no account required.**

<p>
  <a href="https://chesswink.onrender.com"><strong>Live App</strong></a> ·
  <a href="#-features">Features</a> ·
  <a href="#-ai-engines--architecture">Engines</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-deploy">Deploy</a> ·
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

## ✨ Features

| Capability | What You Get |
| :--- | :--- |
| 🎯 **Focus ↔ Coach Mode** | Switch seamlessly mid-game. **Focus** keeps the board clean and distraction-free; **Coach** unlocks live Stockfish 19 evaluation, advantage timeline, circular SVG move badges, hints, undo, and optional hanging-piece threat alerts. |
| 🤖 **Human-Like Bots (250–2250 ELO)** | 9 distinct talking opponents powered by **Maia 3 (Chessformer ONNX)** for natural human play (`250–1950`) and **Stockfish 19** (`2250`), backed by a curated human opening book, variable think times, and reactive animated avatars. |
| 👥 **Zero-Login Play with Friend** | Create a 6-character invite code or link in one click — no sign-up. Features optimistic zero-lag piece animations, premoves, RTT lag compensation, custom time odds, `+15s` gift time, quick emotes, spectator mode, and instant rematches. |
| 📊 **Free Full-Game Review** | Play/Pause walkthrough, advantage graph, **Opening / Middlegame / Endgame** accuracy, blunder-aware **Game Rating**, **Show Best Line** (multi-move PV playback), **Retry Mistakes**, **PGN Import**, and Copy PGN / FEN. Accuracy and rating appear after each player has made at least 8 non-book decisions. |
| 🧩 **Dynamic Puzzles & Endgame Drills** | 100+ adaptive White & Black tactics with personal puzzle rating, 3-minute / 3-lives **Puzzle Rush**, theme filters, and **6 live Endgame Drills** defended by Stockfish 19 (Two-Rook Ladder, Q+K, R+K, Opposition, Outside Passer, Lucena Bridge). |
| 🎨 **Tactile Board & Customization** | 4 board palettes (**Classic Green**, **Violet**, **Slate**, **Walnut**), 4 piece styles (**Modern**, **Classic**, **Bold**, **Minimal**), **L-shaped knight arrows**, color-coded right-click arrows & square marks, Web Audio sound effects, Zen Mode, and full keyboard play. |

---

## 🧠 AI Engines & Architecture

ChessWink runs all AI inference **directly in your browser** via WebAssembly and Web Workers — zero paid API keys, zero server GPU costs, and instant responsiveness.

```mermaid
flowchart LR
  subgraph Browser["Browser Client (COOP/COEP Isolated)"]
    UI["Next.js 15 + Motion Board UI"]
    Maia["Maia 3 Chessformer (ONNX Web)"]
    SF["Stockfish 19 Lite (Multi-Threaded WASM)"]
    IDB["IndexedDB Review Cache + LocalStorage"]
    UI -->|"Bots 250–1950"| Maia
    UI -->|"Master 2250, Hints, Review, Endgames"| SF
    UI <--> IDB
  end

  subgraph Server["Node 22 Server (Render / Docker)"]
    API["Next.js Route Handlers (/api/rooms)"]
    SSE["Server-Sent Events (/stream)"]
    SQLite["node:sqlite (WAL Mode)"]
    API <--> SQLite
    SSE <--> SQLite
  end

  UI <-->|"Optimistic Moves + RTT Comp"| API
  SSE -->|"Live Board, Clocks & Emotes"| UI
```

### Engine Matrix

| Workload | Engine | Highlights |
| :--- | :--- | :--- |
| **Bots `250 – 1950 ELO`** | **Maia 3 (`5m` ONNX)** + Opening Book | Trained on millions of real human games; conditioned on target ELO and recent board history (`priorFens`) for believable human play. |
| **Master Bot (`2250 ELO`)** | **Stockfish 19 Lite WASM** (`UCI_LimitStrength`) | Calibrated `UCI_Elo` with multi-threaded search and realistic human think-time pacing. |
| **Game Review, Hints & Endgames** | **Stockfish 19 Lite WASM** (`MultiPV 2`, `Threads 2–4`) | Depth 12–15 multi-threaded evaluation with multi-move PV (`Show best line`), cached in IndexedDB. Automatically falls back to single-threaded WASM if cross-origin isolation is unavailable. |

---

## 🛠 Tech Stack

<p>
  <img src="https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Motion-0055FF?style=flat-square&logo=framer&logoColor=white" alt="Motion" />
  <img src="https://img.shields.io/badge/Zustand-443E38?style=flat-square" alt="Zustand" />
  <img src="https://img.shields.io/badge/chess.js-739552?style=flat-square" alt="chess.js" />
  <img src="https://img.shields.io/badge/maia3--js-6741FF?style=flat-square" alt="maia3-js" />
  <img src="https://img.shields.io/badge/ONNX_Runtime_Web-005CED?style=flat-square&logo=onnx&logoColor=white" alt="ONNX Runtime Web" />
  <img src="https://img.shields.io/badge/Stockfish_19-17D674?style=flat-square" alt="Stockfish 19" />
  <img src="https://img.shields.io/badge/Node_22_SQLite-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node 22 SQLite" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

---

## 🚀 Quick Start

### Prerequisites
- **Node.js `22.13+`** (required for built-in `node:sqlite`)
- **pnpm** (`corepack enable`)

### Run Locally

```bash
git clone https://github.com/YashwanthDevelops/ChessWink.git
cd ChessWink
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification & Quality Checks

```bash
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint (--max-warnings 0)
pnpm test        # Automated tests for engines, reviews, puzzles, rooms, clocks, and ratings
pnpm build       # Production Next.js standalone build
```

### Import and Review a PGN

Open **Games → Import PGN**, paste a game, and select whether you played White or Black. Imports support standard PGNs and games that start from a custom FEN. Games with no final result remain marked as in progress; imported games are saved locally for review and do not change your activity totals, streak, or bot crowns. The review can retry a verified mistake or blunder from the position before that move.

---

## ☁️ Deploy

### Option 1 — One-Click Free Deploy on Render (Recommended)
This repository ships with [`render.yaml`](./render.yaml) and [`Dockerfile`](./Dockerfile) pre-configured for **Render's Free Web Service** (Node 22 Alpine, standalone Next.js build, SSE streaming, and COOP/COEP headers):

1. Open [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint**.
2. Connect your `ChessWink` repository and click **Apply**.
3. Render builds the Docker image and serves your live HTTPS app automatically.

#### Branded Cold-Start Launcher (`public/start` as a Render Static Site)
Render Free Web Services spin down after inactivity. When a cold service is hit directly, **Render's edge proxy controls the initial wake page** before the Next.js container starts — application code cannot replace Render's default loading page for a brand-new visitor hitting the web service URL directly.

ChessWink handles this in two layers:
- **Returning visitors (automatic):** After the first production visit, [`public/sw.js`](./public/sw.js) caches [`public/start/index.html`](./public/start/index.html) and intercepts Render's unmarked wake HTML (as well as slow or offline navigations) on app routes, polling [`/api/ready`](./src/app/api/ready/route.ts) and resuming the exact URL once awake.
- **First-time visitors (separate static launcher):** Deploy `public/start` as a free **Render Static Site** (static sites never spin down) and share that URL as your entry point:
  1. Open [dashboard.render.com](https://dashboard.render.com) → **New +** → **Static Site**.
  2. Connect your `ChessWink` repository.
  3. Leave **Build Command** empty.
  4. Set **Publish Directory** to `public/start`.
  5. Click **Create Static Site**.
  6. If your web service uses a different hostname than `https://chesswink.onrender.com`, update `APP_ORIGIN` (and the `<noscript>` fallback link) in [`public/start/index.html`](./public/start/index.html). Deep links can be passed via `?to=/games` (or any relative app path).

### Option 2 — Self-Host with Docker

```bash
docker build -t chesswink .
docker run -p 3000:3000 -e CHESSWINK_ROOM_DIR=/tmp/chesswink chesswink
```

> **Note on Friend Rooms:** Multiplayer rooms use `node:sqlite` (WAL mode) + Server-Sent Events (`/api/rooms/[code]/stream`). Keep all requests routed to a single persistent Node instance with a writable `CHESSWINK_ROOM_DIR` (inactive rooms expire automatically after 7 days).

---

## 📱 Android App (Capacitor — Offline-First)

ChessWink ships with a **Capacitor Android project** (`android/`, `capacitor.config.ts`) wrapping the exact ChessWink mobile UI with native haptics, hardware back-button handling, dark `#141416` status bar & splash screen, and bundled offline **Maia 3 + Stockfish 19** engines. Bots, puzzles, endgame drills, and full-game review work completely offline; **Play with Friend** rooms connect to `https://chesswink.onrender.com`.

### Build a Downloadable APK via GitHub Actions (No Local Android SDK Required)
1. Open your repository on GitHub → **Actions** → **Build Android APK** → **Run workflow**.
2. Download the `ChessWink-android-debug` artifact (`app-debug.apk`) and install it on your Android device.

### Build & Run Locally with Android Studio
```bash
pnpm mobile:sync       # Exports static offline bundle to ./out and syncs into ./android
npx cap open android   # Opens ./android in Android Studio (Build → Build APK or Run)
```

---

## ⌨️ Controls & Accessibility

- **Move pieces:** Click/tap two squares, drag & drop, or premove while waiting for your opponent.
- **Arrows & highlights:** Right-click drag to draw arrows (knight vectors automatically draw **L-shaped arrows**); right-click a square to highlight it. Hold `Shift` (red), `Ctrl`/`Cmd` (blue), or `Alt` (green) for colored arrows.
- **Keyboard play:** Focus the board, move with `Arrow` keys, select/place with `Enter` or `Space`, and cancel with `Escape`.
- **Motion & Privacy:** Supports OS `prefers-reduced-motion`, in-app `Reduced` speed, **Zen Mode**, and keeps all game history (last 40 games) and preferences locally in your browser.

---

## 📁 Project Structure

```text
├── public/
│   ├── maia/                # Self-hosted Maia 3 (5m) ONNX weights
│   ├── ort/                 # Self-hosted ONNX Runtime Web WASM
│   ├── start/               # Standalone cold-start launcher (deployable as a Render Static Site)
│   ├── stockfish/           # Stockfish 19 Lite (MT + single-threaded WASM)
│   └── sw.js                # Narrow cold-start service worker for returning visitors
├── src/
│   ├── app/                 # App Router pages (/, /bots, /puzzles, /friends, /games, /play)
│   │   └── api/             # Multiplayer rooms (/api/rooms) + readiness probe (/api/ready)
│   ├── components/
│   │   ├── chess/           # TempoBoard, ChessPiece, BotAvatar, StaticMiniBoard
│   │   ├── play/            # SummaryReviewPanel, MoveClassificationFX, Tactic, EndgameDrills
│   │   ├── shell/           # Persistent AppShell, PlayModal, Settings, OnboardingTour
│   │   └── ui/              # ClassificationIcon, ClockPill, MoveBadge, Sheet
│   ├── engine/              # maiaBridge, stockfishBridge, openingBook, reviewEngine, cache
│   ├── lib/                 # tokens, puzzles, puzzleEngine, endgames, botChatter, roomStore
│   └── store/               # Persisted Zustand app state
├── tests/                   # Node test suite
├── design.md                # ChessWink Design System specification
├── Dockerfile               # Node 22 Alpine standalone container
└── render.yaml              # Render Free Blueprint configuration
```

---

## 🎨 Design System

Full documentation of ChessWink's visual tokens, board palettes, typography, move-classification vector icons, motion tiers, and responsive architecture lives in [**`design.md`**](./design.md).

---

## 📄 Credits & Licenses

- **Stockfish 19** (`stockfish.js`) — licensed under **GPL-3.0**.
- **Maia 3 / Chessformer** (`maia3-js` & CSSLab) — human-like neural chess modeling.
- **`chess.js`** & **Phosphor Icons** — move validation and iconography.
