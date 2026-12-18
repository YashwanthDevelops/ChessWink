import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PersistentShell } from "@/components/shell/AppShell";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#141416",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_API_ORIGIN || "https://chesswink.onrender.com",
  ),
  title: "ChessWink — Play chess and review your moves",
  description:
    "Play chess against human-like Maia & Stockfish bots or friends, practice rated tactics, and review your moves. No account needed.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ChessWink",
  },
  openGraph: {
    title: "ChessWink — Play chess and review your moves",
    description:
      "Zero-login friend matches, human-like Maia 3 & Stockfish 19 bots, rated puzzles, and free Game Review.",
    type: "website",
    siteName: "ChessWink",
  },
  twitter: {
    card: "summary",
    title: "ChessWink — Play chess and review your moves",
    description:
      "Zero-login friend matches, human-like Maia 3 & Stockfish 19 bots, rated puzzles, and free Game Review.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-board-theme="sage"
      data-ui-theme="dark"
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] antialiased selection:bg-[var(--accent-primary-soft)] selection:text-[var(--text-primary)]">
        <ThemeProvider>
          <PersistentShell>{children}</PersistentShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
