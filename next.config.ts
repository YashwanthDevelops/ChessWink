import type { NextConfig } from "next";

const isMobileExport = process.env.NEXT_PUBLIC_MOBILE_BUILD === "1";

const nextConfig: NextConfig = {
  output: isMobileExport
    ? "export"
    : process.env.NEXT_OUTPUT_STANDALONE === "1" ||
        process.platform !== "win32"
      ? "standalone"
      : undefined,
  reactStrictMode: true,
  devIndicators: false,
  ...(isMobileExport
    ? {
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [
                { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
                {
                  key: "Cross-Origin-Embedder-Policy",
                  value: "credentialless",
                },
                {
                  key: "X-ChessWink-Document",
                  value: "chesswink-document-v1",
                },
              ],
            },
            {
              source: "/(stockfish|maia|ort)/(.*)",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
            {
              source: "/puzzles/(.*)",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=86400, stale-while-revalidate=604800",
                },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
