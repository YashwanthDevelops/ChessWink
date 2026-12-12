import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PersistentShell } from "@/components/shell/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChessWink — Play chess and review your moves",
  description:
    "Play chess against human-like Maia & Stockfish bots or friends, practice rated tactics, and review your moves. No account needed.",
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
