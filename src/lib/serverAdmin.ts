import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { isRecord } from "@/lib/api";

export type AnnouncementTone = "emerald" | "info" | "warning";

export interface GlobalAnnouncement {
  text: string;
  tone: AnnouncementTone;
  updatedAt: number;
}

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  updatedAt: number;
}

export interface AdminEventEntry {
  id: string;
  at: number;
  kind: "room" | "admin" | "security" | "system";
  summary: string;
  detail?: string;
}

export interface KeepAlivePingEntry {
  at: number;
  source: string;
}

interface ServerAdminRuntime {
  db?: DatabaseSync;
  events: AdminEventEntry[];
  pings: KeepAlivePingEntry[];
  totalPings: number;
  bootedAt: number;
}

const runtimeHost = globalThis as typeof globalThis & {
  __chesswinkAdminRuntime?: ServerAdminRuntime;
};

function runtime(): ServerAdminRuntime {
  if (!runtimeHost.__chesswinkAdminRuntime) {
    runtimeHost.__chesswinkAdminRuntime = {
      events: [],
      pings: [],
      totalPings: 0,
      bootedAt: Date.now(),
    };
  }
  return runtimeHost.__chesswinkAdminRuntime;
}

function configDb(): DatabaseSync {
  const rt = runtime();
  if (rt.db) return rt.db;
  const dir =
    process.env.CHESSWINK_ROOM_DIR || join(process.cwd(), ".chesswink");
  mkdirSync(dir, { recursive: true });
  const SQLite = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const db = new SQLite.DatabaseSync(join(dir, "rooms.sqlite"));
  db.exec(
    "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS admin_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated INTEGER NOT NULL);",
  );
  rt.db = db;
  return db;
}

function readKv(key: string): unknown {
  try {
    const row = configDb()
      .prepare("SELECT v FROM admin_kv WHERE k=?")
      .get(key);
    if (!row?.v) return null;
    return JSON.parse(String(row.v));
  } catch {
    return null;
  }
}

function writeKv(key: string, value: unknown): void {
  const db = configDb();
  if (value === null) {
    db.prepare("DELETE FROM admin_kv WHERE k=?").run(key);
    return;
  }
  db.prepare(
    "INSERT OR REPLACE INTO admin_kv (k, v, updated) VALUES (?, ?, ?)",
  ).run(key, JSON.stringify(value), Date.now());
}

export function getGlobalAnnouncement(): GlobalAnnouncement | null {
  const saved = readKv("announcement");
  if (!isRecord(saved) || typeof saved.text !== "string" || !saved.text.trim()) {
    return null;
  }
  const tone: AnnouncementTone =
    saved.tone === "warning" || saved.tone === "info" ? saved.tone : "emerald";
  return {
    text: saved.text,
    tone,
    updatedAt: typeof saved.updatedAt === "number" ? saved.updatedAt : 0,
  };
}

export function setGlobalAnnouncement(
  text: string,
  tone: AnnouncementTone = "emerald",
): GlobalAnnouncement | null {
  const clean = text.trim().slice(0, 220);
  if (!clean) {
    writeKv("announcement", null);
    recordAdminEvent("admin", "Cleared global announcement");
    return null;
  }
  const safeTone: AnnouncementTone =
    tone === "warning" || tone === "info" ? tone : "emerald";
  const next: GlobalAnnouncement = {
    text: clean,
    tone: safeTone,
    updatedAt: Date.now(),
  };
  writeKv("announcement", next);
  recordAdminEvent("admin", "Published global announcement", clean);
  return next;
}

const DEFAULT_MAINTENANCE_MESSAGE =
  "New friend matches are briefly paused for server maintenance. Active games continue normally.";

export function getMaintenanceConfig(): MaintenanceConfig {
  const saved = readKv("maintenance");
  if (!isRecord(saved)) {
    return {
      enabled: false,
      message: DEFAULT_MAINTENANCE_MESSAGE,
      updatedAt: 0,
    };
  }
  return {
    enabled: Boolean(saved.enabled),
    message:
      typeof saved.message === "string" && saved.message.trim()
        ? saved.message.trim()
        : DEFAULT_MAINTENANCE_MESSAGE,
    updatedAt: Number(saved.updatedAt ?? 0),
  };
}

export function setMaintenanceConfig(
  enabled: boolean,
  message?: string,
): MaintenanceConfig {
  const prev = getMaintenanceConfig();
  const next: MaintenanceConfig = {
    enabled: Boolean(enabled),
    message:
      typeof message === "string" && message.trim()
        ? message.trim().slice(0, 220)
        : prev.message || DEFAULT_MAINTENANCE_MESSAGE,
    updatedAt: Date.now(),
  };
  writeKv("maintenance", next);
  recordAdminEvent(
    "admin",
    next.enabled ? "Enabled maintenance mode" : "Disabled maintenance mode",
    next.enabled ? next.message : undefined,
  );
  return next;
}

export function recordAdminEvent(
  kind: AdminEventEntry["kind"],
  summary: string,
  detail?: string,
): void {
  const rt = runtime();
  rt.events.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    kind,
    summary,
    detail: detail ? detail.slice(0, 180) : undefined,
  });
  if (rt.events.length > 80) rt.events.length = 80;
}

export function getAdminEvents(): AdminEventEntry[] {
  return [...runtime().events];
}

export function classifyPingSource(userAgent: string | null): string {
  const ua = (userAgent ?? "").toLowerCase();
  if (ua.includes("chesswink-keepalive-gha")) return "GitHub Actions";
  if (ua.includes("uptimerobot")) return "UptimeRobot";
  if (ua.includes("cron-job")) return "cron-job.org";
  if (ua.includes("betterstack") || ua.includes("betteruptime"))
    return "Better Stack";
  if (ua.includes("chesswink-admin-test")) return "Admin Manual Test";
  if (ua.includes("curl") || ua.includes("node") || ua.includes("python"))
    return "External Script";
  if (ua.includes("mozilla") || ua.includes("chrome") || ua.includes("safari"))
    return "Browser / App";
  return "Health Ping";
}

export function recordReadyPing(source: string): void {
  const rt = runtime();
  rt.totalPings += 1;
  rt.pings.unshift({ at: Date.now(), source });
  if (rt.pings.length > 25) rt.pings.length = 25;
}

export function getKeepAliveStats() {
  const rt = runtime();
  const lastPingAt = rt.pings[0]?.at ?? null;
  const prevPingAt = rt.pings[1]?.at ?? null;
  const lastGapMs =
    lastPingAt && prevPingAt ? Math.max(0, lastPingAt - prevPingAt) : null;
  return {
    bootedAt: rt.bootedAt,
    totalPings: rt.totalPings,
    lastPingAt,
    lastGapMs,
    recentPings: [...rt.pings],
  };
}
