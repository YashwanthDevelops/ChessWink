import { execSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const stashDir = resolve(root, ".mobile-build-stash");
const serverOnlyPaths = [
  { src: resolve(root, "src/app/api"), dst: resolve(stashDir, "api") },
  { src: resolve(root, "src/app/play/[code]"), dst: resolve(stashDir, "play-code") },
  { src: resolve(root, "src/app/admin"), dst: resolve(stashDir, "admin") },
  { src: resolve(root, "src/app/tournament"), dst: resolve(stashDir, "tournament") },
];

function restore() {
  for (const { src, dst } of serverOnlyPaths) {
    if (existsSync(dst) && !existsSync(src)) {
      renameSync(dst, src);
    }
  }
  if (existsSync(stashDir)) {
    rmSync(stashDir, { recursive: true, force: true });
  }
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    restore();
    process.exit(sig === "SIGINT" ? 130 : 143);
  });
}

mkdirSync(stashDir, { recursive: true });
try {
  // Clean previous Next.js type/build artifacts so stashed routes aren't referenced
  rmSync(resolve(root, ".next"), { recursive: true, force: true });
  rmSync(resolve(root, "out"), { recursive: true, force: true });

  for (const { src, dst } of serverOnlyPaths) {
    if (existsSync(src)) {
      renameSync(src, dst);
    }
  }

  execSync("npx next build", {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_MOBILE_BUILD: "1",
      NEXT_PUBLIC_API_ORIGIN:
        process.env.NEXT_PUBLIC_API_ORIGIN || "https://chesswink.onrender.com",
    },
  });

  for (const required of [
    "out/index.html",
    "out/maia",
    "out/ort",
    "out/stockfish",
    "out/puzzles/tactics-bank.json",
  ]) {
    if (!existsSync(resolve(root, required))) {
      throw new Error(`Mobile export missing required asset: ${required}`);
    }
  }
  // Remove multi-threaded Stockfish artifacts that cannot run in Capacitor without COOP/COEP
  for (const unused of [
    "out/stockfish/stockfish-19-lite.js",
    "out/stockfish/stockfish-19-lite.wasm",
  ]) {
    rmSync(resolve(root, unused), { force: true });
  }
  console.log("\n✓ Mobile static export ready in ./out (with offline Maia 3 & Stockfish 19)");
} finally {
  restore();
}
