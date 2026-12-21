# Contributing to ChessWink

Thanks for your interest in contributing to **ChessWink**! Whether you are fixing a bug, improving mobile UX, adding new tactics/endgames, or refining engine analysis, contributions are welcome.

---

## Prerequisites

- **Node.js `22.13+`** (required for built-in `node:sqlite`)
- **pnpm** (`corepack enable`)
- **Git**

---

## Local Setup

```bash
git clone https://github.com/YashwanthDevelops/ChessWink.git
cd ChessWink
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`.

### Optional Local Environment Variables (`.env.local`)

Never commit `.env` or `.env.local` files. For testing Super Admin locally:

```bash
CHESSWINK_ADMIN_SECRET=your-local-dev-password-min-8-chars
```

Then visit `http://localhost:3000/admin`.

---

## Verification Checklist

Run all checks before opening a pull request. Every check must pass with **zero warnings**:

```bash
pnpm typecheck     # Strict TypeScript check (tsc --noEmit)
pnpm lint          # ESLint (eslint src tests --max-warnings 0)
pnpm test          # Full automated Node test suite
pnpm mobile:build  # Verifies Capacitor offline static export (./out)
pnpm build         # Verifies production Next.js server build (.next)
```

> **Tip:** Always run `pnpm mobile:build` **before** `pnpm build` if you want both `./out` and `.next` fresh locally, since `mobile:build` cleans `.next` before exporting `./out`.

---

## Architecture Guidelines

- **Client-side AI only**: Maia 3 (`public/maia/`) and Stockfish 19 (`public/stockfish/`) run locally in Web Workers / WASM. Do not introduce paid external AI APIs for core gameplay or review.
- **Deterministic Game Reviews**: Friend-match reviews must remain symmetric and deterministic across both players (see `src/engine/reviewEngine.ts` and `/api/rooms/[code]/review`).
- **Capacitor Static Export Compatibility**: Server-only routes (`src/app/api`, `src/app/play/[code]`, `src/app/admin`, `src/app/tournament`) are stashed during `pnpm mobile:build` via [`scripts/build-mobile.mjs`](./scripts/build-mobile.mjs). If you add a new server-only dynamic route, update `serverOnlyPaths` in `scripts/build-mobile.mjs`.
- **Design & Accessibility**:
  - Follow the visual tokens and board palettes documented in [`design.md`](./design.md).
  - Honor `prefers-reduced-motion` for all animations (`motion/react` `useReducedMotion` and CSS media queries).
  - Verify both **Desktop (`1280×800`)** and **Mobile (`390×844`)** viewports with zero horizontal overflow.
- **Security**:
  - Never expose room `seatToken`s in public or admin JSON responses.
  - Keep `/admin` and `/api/admin/**` gated by `isAdminRequest(req)` (fail closed when `CHESSWINK_ADMIN_SECRET` is unset).

---

## Pull Request Process

1. Fork the repository and create a descriptive branch from `main` (e.g., `feat/clock-sound-toggle` or `fix/mobile-board-scroll`).
2. Keep changes focused and add/update tests in `tests/` when changing engine, room, tournament, or API logic.
3. Run the full verification checklist above.
4. Open a Pull Request describing **what** changed, **why**, and include desktop/mobile screenshots for UI changes.

---

## Reporting Bugs

Please open a GitHub Issue with:
- Device & browser (e.g., Desktop Chrome, Android APK, iOS Safari)
- Steps to reproduce
- Expected vs. actual behavior (and screenshots or PGN if relevant)

---

## License

By contributing to ChessWink, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
