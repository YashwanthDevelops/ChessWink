import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tempo — Beginner-First Chess Platform",
  description:
    "Play calibrated ELO bots, review every game with Focus or Coach live summaries, solve puzzles, and challenge friends with zero login.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-board-theme="taketake"
      data-ui-theme="dark"
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] antialiased selection:bg-[var(--accent-primary-soft)] selection:text-[var(--text-primary)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
