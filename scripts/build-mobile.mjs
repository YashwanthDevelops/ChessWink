import { execSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const stashDir = resolve(root, ".mobile-build-stash");
const serverOnlyPaths = [
  { src: resolve(root, "src/app/api"), dst: resolve(stashDir, "api") },
  { src: resolve(root, "src/app/play/[code]"), dst: resolve(stashDir, "play-code") },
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

process.on("SIGINT", () => {
  restore();
  process.exit(130);
});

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

  for (const required of ["out/index.html", "out/maia", "out/ort", "out/stockfish"]) {
    if (!existsSync(resolve(root, required))) {
      throw new Error(`Mobile export missing required asset: ${required}`);
    }
  }
  console.log("\n✓ Mobile static export ready in ./out (with offline Maia 3 & Stockfish 19)");
} finally {
  restore();
}
