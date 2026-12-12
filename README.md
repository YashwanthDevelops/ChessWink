# ChessWink

Play chess against bots or a friend, solve a daily puzzle, and replay the moves that changed your game. ChessWink runs in the browser without an account.

- **Focus** keeps the board clear. Switch to **Coach** for move feedback, hints and undo.
- **Game review** lets you scrub the evaluation graph, revisit moves by category and retry mistakes.
- **Board settings** include four palettes, four piece styles, sound controls and reduced motion.
- **Friend rooms** support invite links, time odds, spectators, draw offers and rematches.

## Run locally

Use Node.js 22.13 or newer with pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost on port 3000](http://localhost:3000). For a production build, run `pnpm build` and `pnpm start`.

## Controls and storage

Tap two squares or drag a piece. With the board focused, use arrow keys and Enter or Space. Escape clears a selection. Timed games start the clock after both players have moved. Leaving a running game does not pause its clock.

Preferences, bot progress and the most recent 40 games stay in this browser. Clearing site data removes game history and anonymous player seats. The local review engine estimates move quality. Positions outside the short search horizon can be misjudged.

Friend rooms require a Node server with a persistent, writable SQLite directory. Set `CHESSWINK_ROOM_DIR` or use the default `.chesswink` directory. Keep all processes on the same host and file. Inactive rooms expire after seven days. Use a host that supports streaming responses.

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
