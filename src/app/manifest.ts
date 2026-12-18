import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ChessWink",
    short_name: "ChessWink",
    description:
      "Play chess against human-like Maia & Stockfish bots or friends, train rated tactics, and review every move for free.",
    start_url: "/",
    display: "standalone",
    background_color: "#141416",
    theme_color: "#141416",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
