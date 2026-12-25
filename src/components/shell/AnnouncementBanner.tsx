"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Info, Megaphone, Warning, X } from "@phosphor-icons/react";
import { apiUrl, isRecord } from "@/lib/api";

interface LiveAnnouncement {
  text: string;
  tone: "emerald" | "info" | "warning";
  updatedAt: number;
}

const DISMISS_KEY = "cw-dismissed-announcement-ts";

function parseAnnouncement(value: unknown): LiveAnnouncement | null {
  if (!isRecord(value) || typeof value.text !== "string") return null;
  const tone =
    value.tone === "warning" || value.tone === "info" ? value.tone : "emerald";
  const updatedAt = typeof value.updatedAt === "number" ? value.updatedAt : 0;
  return { text: value.text, tone, updatedAt };
}

export function AnnouncementBanner() {
  const pathname = usePathname() ?? "/";
  const [announcement, setAnnouncement] =
    React.useState<LiveAnnouncement | null>(null);
  const [dismissedAt, setDismissedAt] = React.useState<number>(0);

  React.useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(DISMISS_KEY) || "0");
      if (Number.isFinite(saved)) setDismissedAt(saved);
    } catch {}
  }, []);

  React.useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let active = true;

    const load = async () => {
      try {
        const res = await fetch(apiUrl("/api/status"), { cache: "no-store" });
        if (!res.ok || !active) return;
        const data: unknown = await res.json();
        if (active && isRecord(data)) {
          setAnnouncement(parseAnnouncement(data.announcement));
        }
      } catch {}
    };

    void load();
    const id = window.setInterval(() => void load(), 60_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [pathname]);

  if (
    pathname.startsWith("/admin") ||
    !announcement ||
    !announcement.text ||
    announcement.updatedAt <= dismissedAt
  ) {
    return null;
  }

  const toneClasses =
    announcement.tone === "warning"
      ? "bg-amber-500/12 border-amber-400/30 text-amber-100"
      : announcement.tone === "info"
        ? "bg-sky-500/12 border-sky-400/30 text-sky-100"
        : "bg-[#17D674]/12 border-[#17D674]/30 text-emerald-100";

  const Icon =
    announcement.tone === "warning"
      ? Warning
      : announcement.tone === "info"
        ? Info
        : Megaphone;

  return (
    <div
      role="status"
      className={`mx-3 mt-2.5 mb-0.5 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs sm:text-[13px] ${toneClasses}`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        <Icon size={15} weight="bold" className="shrink-0" />
        <span className="truncate sm:whitespace-normal">{announcement.text}</span>
      </span>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => {
          setDismissedAt(announcement.updatedAt);
          try {
            sessionStorage.setItem(DISMISS_KEY, String(announcement.updatedAt));
          } catch {}
        }}
        className="shrink-0 rounded-md p-1 opacity-75 hover:opacity-100 hover:bg-white/10 transition"
      >
        <X size={13} weight="bold" />
      </button>
    </div>
  );
}
