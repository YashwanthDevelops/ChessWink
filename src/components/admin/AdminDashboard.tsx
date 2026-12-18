"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowsClockwise,
  Broadcast,
  Broom,
  ChatCircleText,
  Check,
  Clock,
  Copy,
  Crown,
  Database,
  DownloadSimple,
  Eye,
  FileText,
  Heartbeat,
  LockSimple,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  Pulse,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
  Trash,
  Trophy,
  UsersThree,
  Warning,
  XCircle,
} from "@phosphor-icons/react";
import type { AdminRoomSummary, ChatMessage } from "@/lib/roomStore";
import type {
  AdminEventEntry,
  AnnouncementTone,
  GlobalAnnouncement,
  KeepAlivePingEntry,
  MaintenanceConfig,
} from "@/lib/serverAdmin";
import type { PublicTournamentSnapshot } from "@/lib/tournamentStore";

interface AdminOverview {
  serverNow: number;
  uptimeSec: number;
  nodeVersion: string;
  platform: string;
  memoryMb: { rss: number; heapUsed: number; heapTotal: number };
  streams: { activeRooms: number; activeListeners: number };
  counts: { total: number; playing: number; waiting: number; finished: number };
  dbStats: {
    dbPath: string;
    sizeBytes: number;
    totalRooms: number;
    playing: number;
    waiting: number;
    finished: number;
    totalChatMessages: number;
    totalReviews: number;
  };
  keepAlive: {
    bootedAt: number;
    totalPings: number;
    lastPingAt: number | null;
    lastGapMs: number | null;
    recentPings: KeepAlivePingEntry[];
  };
  announcement: GlobalAnnouncement | null;
  maintenance: MaintenanceConfig;
  events: AdminEventEntry[];
  tournaments?: PublicTournamentSnapshot[];
  rooms: AdminRoomSummary[];
}

type AdminTab = "rooms" | "tournaments" | "controls" | "keepalive" | "database";

function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatAge(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function formatCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)}–${code.slice(3)}` : code;
}

export function AdminDashboard() {
  const [authState, setAuthState] = React.useState<
    "checking" | "unconfigured" | "locked" | "authenticated"
  >("checking");
  const [password, setPassword] = React.useState("");
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [tab, setTab] = React.useState<AdminTab>("rooms");
  const [data, setData] = React.useState<AdminOverview | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [autoRefresh, setAutoRefresh] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "playing" | "waiting" | "finished"
  >("all");
  const [query, setQuery] = React.useState("");

  const [expandedPgn, setExpandedPgn] = React.useState<string | null>(null);
  const [expandedMod, setExpandedMod] = React.useState<string | null>(null);
  const [expandedChat, setExpandedChat] = React.useState<{
    code: string;
    messages: ChatMessage[];
  } | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  // Create room inline form
  const [showCreateRoom, setShowCreateRoom] = React.useState(false);
  const [newRoomHost, setNewRoomHost] = React.useState("Admin");
  const [newRoomTc, setNewRoomTc] = React.useState("180:2:3 + 2");
  const [newRoomSide, setNewRoomSide] = React.useState<
    "random" | "white" | "black"
  >("random");

  // Broadcast & Maintenance inputs
  const [bannerDraft, setBannerDraft] = React.useState("");
  const [bannerTone, setBannerTone] =
    React.useState<AnnouncementTone>("emerald");
  const [maintDraft, setMaintDraft] = React.useState("");
  const configSynced = React.useRef(false);

  // Event log filter
  const [eventFilter, setEventFilter] = React.useState<
    "all" | "room" | "admin" | "security" | "system"
  >("all");

  // Create tournament form
  const [trnName, setTrnName] = React.useState("Friday Night Blitz");
  const [trnSize, setTrnSize] = React.useState<4 | 8 | 16>(4);
  const [trnTc, setTrnTc] = React.useState("180:2:3 + 2");
  const [trnAutoStart, setTrnAutoStart] = React.useState(true);

  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const flash = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const copyText = React.useCallback(
    async (key: string, text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        flash(`Copied ${label}`);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 1600);
      } catch {
        flash("Clipboard access blocked by browser.");
      }
    },
    [flash],
  );

  const loadRooms = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/admin/rooms", { cache: "no-store" });
      if (res.status === 401) {
        setAuthState("locked");
        setData(null);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as AdminOverview;
      setData(json);
      if (!configSynced.current) {
        configSynced.current = true;
        setBannerDraft(json.announcement?.text ?? "");
        setBannerTone(json.announcement?.tone ?? "emerald");
        setMaintDraft(json.maintenance.message);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((json: { configured?: boolean; authenticated?: boolean }) => {
        if (!active) return;
        if (!json.configured) {
          setAuthState("unconfigured");
        } else if (json.authenticated) {
          setAuthState("authenticated");
          void loadRooms();
        } else {
          setAuthState("locked");
        }
      })
      .catch(() => {
        if (active) setAuthState("locked");
      });
    return () => {
      active = false;
    };
  }, [loadRooms]);

  React.useEffect(() => {
    if (authState !== "authenticated" || !autoRefresh) return;
    const id = window.setInterval(() => {
      void loadRooms(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [authState, autoRefresh, loadRooms]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(json.error ?? "Authentication failed");
        return;
      }
      setPassword("");
      configSynced.current = false;
      setAuthState("authenticated");
      await loadRooms();
    } catch {
      setAuthError("Network error while signing in");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => null);
    setData(null);
    configSynced.current = false;
    setAuthState("locked");
  };

  const postConfig = async (
    key: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyKey(key);
    try {
      const res = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        flash(successMsg);
        await loadRooms(true);
      } else {
        flash("Action failed.");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const postRoomAction = async (
    code: string,
    key: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyKey(key);
    try {
      const res = await fetch(`/api/admin/rooms/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        flash(successMsg);
        if (payload.action === "clearChat" && expandedChat?.code === code) {
          setExpandedChat({ code, messages: [] });
        }
        await loadRooms(true);
      } else {
        flash(`Action failed for ${formatCode(code)}.`);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRoom = async (code: string) => {
    setBusyKey(`del:${code}`);
    try {
      const res = await fetch(`/api/admin/rooms/${code}`, { method: "DELETE" });
      if (res.ok) {
        if (expandedChat?.code === code) setExpandedChat(null);
        flash(`Deleted room ${formatCode(code)}.`);
        await loadRooms(true);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleInspectChat = async (code: string) => {
    if (expandedChat?.code === code) {
      setExpandedChat(null);
      return;
    }
    setBusyKey(`chat:${code}`);
    try {
      const res = await fetch(`/api/admin/rooms/${code}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { chat?: ChatMessage[] };
        setExpandedChat({ code, messages: json.chat ?? [] });
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handlePurgeFinished = async () => {
    setBusyKey("purge");
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "purgeFinished" }),
      });
      const json = (await res.json().catch(() => ({}))) as { purged?: number };
      if (res.ok) {
        flash(`Purged ${json.purged ?? 0} finished room(s).`);
        await loadRooms(true);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateAdminRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const [baseStr, incStr, label] = newRoomTc.split(":");
    setBusyKey("createRoom");
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "createRoom",
          creatorName: newRoomHost.trim() || "Admin Host",
          whiteBaseSec: Number(baseStr) || 180,
          blackBaseSec: Number(baseStr) || 180,
          incSec: Number(incStr) || 2,
          timeControlLabel: label || "3 + 2",
          side: newRoomSide,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { code?: string };
      if (res.ok && json.code) {
        setShowCreateRoom(false);
        const invite = `${window.location.origin}/play/${json.code}`;
        await copyText(`invite:${json.code}`, invite, `invite ${formatCode(json.code)}`);
        await loadRooms(true);
      } else {
        flash("Could not create room.");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    const [baseStr, incStr, label] = trnTc.split(":");
    setBusyKey("createTrn");
    try {
      const res = await fetch("/api/admin/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trnName.trim() || "ChessWink Knockout",
          size: trnSize,
          whiteBaseSec: Number(baseStr) || 180,
          incSec: Number(incStr) || 2,
          timeControlLabel: label || "3 + 2",
          autoStart: trnAutoStart,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        tournament?: PublicTournamentSnapshot;
      };
      if (res.ok && json.tournament) {
        const joinUrl = `${window.location.origin}/tournament/${json.tournament.code}`;
        await copyText(
          `trn:${json.tournament.code}`,
          joinUrl,
          `tournament link ${formatCode(json.tournament.code)}`,
        );
        await loadRooms(true);
      } else {
        flash("Could not create tournament.");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const postTournamentAction = async (
    code: string,
    key: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyKey(key);
    try {
      const res = await fetch(`/api/admin/tournaments/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) {
        flash(successMsg);
        await loadRooms(true);
      } else {
        flash(json.error ?? "Tournament action failed.");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteTournament = async (code: string) => {
    setBusyKey(`delTrn:${code}`);
    try {
      const res = await fetch(`/api/admin/tournaments/${code}`, {
        method: "DELETE",
      });
      if (res.ok) {
        flash(`Deleted tournament ${formatCode(code)}.`);
        await loadRooms(true);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const filteredRooms = React.useMemo(() => {
    const rooms = data?.rooms ?? [];
    const q = query.trim().toLowerCase();
    return rooms.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        (r.whiteName ?? "").toLowerCase().includes(q) ||
        (r.blackName ?? "").toLowerCase().includes(q)
      );
    });
  }, [data?.rooms, statusFilter, query]);

  const filteredEvents = React.useMemo(() => {
    const events = data?.events ?? [];
    if (eventFilter === "all") return events;
    return events.filter((e) => e.kind === eventFilter);
  }, [data?.events, eventFilter]);

  if (authState === "checking") {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 text-[#9c9ba8]">
        Checking admin session…
      </div>
    );
  }

  if (authState === "unconfigured") {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#16161d] border border-white/10 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 grid place-items-center text-amber-300">
              <LockSimple size={20} weight="bold" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#f6f6f9] m-0">
                Super Admin Locked
              </h1>
              <p className="text-xs text-[#9c9ba8] m-0">
                Server environment variable not set
              </p>
            </div>
          </div>
          <p className="text-sm text-[#c7c6d1] leading-relaxed">
            Set{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40 text-emerald-300 font-mono text-xs">
              CHESSWINK_ADMIN_SECRET
            </code>{" "}
            (at least 8 characters) in Render → Environment Variables (or your
            local{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40 text-xs">
              .env.local
            </code>
            ), then reload this page.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-emerald-400 hover:underline"
          >
            Back to ChessWink
          </Link>
        </div>
      </div>
    );
  }

  if (authState === "locked") {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl bg-[#16161d] border border-white/10 p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 grid place-items-center text-emerald-400">
              <ShieldCheck size={22} weight="bold" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#f6f6f9] m-0">
                Super Admin
              </h1>
              <p className="text-xs text-[#9c9ba8] m-0">
                ChessWink owner command center
              </p>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#c7c6d1]">
              Admin password
            </span>
            <input
              type="password"
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter CHESSWINK_ADMIN_SECRET"
              className="w-full rounded-xl bg-[#0e0e13] border border-white/15 px-3.5 py-2.5 text-sm text-[#f6f6f9] outline-none focus:border-emerald-400"
            />
          </label>

          {authError && (
            <p role="alert" className="text-xs text-red-400 m-0">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !password}
            className="w-full rounded-xl bg-[#17D674] hover:brightness-105 disabled:opacity-50 text-[#071a0e] font-bold text-sm py-2.5 transition cursor-pointer"
          >
            {submitting ? "Verifying…" : "Unlock Super Admin"}
          </button>

          <div className="pt-1 text-center">
            <Link href="/" className="text-xs text-[#9c9ba8] hover:text-white">
              Return to ChessWink
            </Link>
          </div>
        </form>
      </div>
    );
  }

  const readyUrl = origin ? `${origin}/api/ready` : "/api/ready";
  const lastPingAgeMs =
    data?.keepAlive.lastPingAt && data.serverNow
      ? Math.max(0, data.serverNow - data.keepAlive.lastPingAt)
      : null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6 space-y-5 text-[#f6f6f9]">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 grid place-items-center text-emerald-400">
            <ShieldCheck size={22} weight="bold" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold m-0">ChessWink Super Admin</h1>
              {data?.maintenance.enabled && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  Maintenance
                </span>
              )}
            </div>
            <p className="text-xs text-[#9c9ba8] m-0">
              Live moderation, broadcasts, 24/7 keep-alive telemetry, and SQLite
              controls
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              autoRefresh
                ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                : "bg-white/5 border-white/10 text-[#9c9ba8]"
            }`}
          >
            Auto-refresh: {autoRefresh ? "5s" : "Off"}
          </button>
          <button
            type="button"
            onClick={() => void loadRooms()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
          >
            <ArrowsClockwise
              size={14}
              weight="bold"
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
          <Link
            href="/"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10"
          >
            App Home
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 border border-red-400/25 text-red-300 cursor-pointer"
          >
            <SignOut size={14} weight="bold" />
            Sign out
          </button>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2.5 text-sm text-emerald-200"
        >
          {toast}
        </div>
      )}

      {/* Top 4 Live Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#16161d] border border-white/10 p-4">
          <div className="flex items-center gap-2 text-xs text-[#9c9ba8]">
            <Broadcast size={15} weight="bold" className="text-emerald-400" />
            Live SSE Streams
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono">
            {data?.streams.activeListeners ?? 0}
          </div>
          <div className="text-xs text-[#9c9ba8] mt-0.5">
            across {data?.streams.activeRooms ?? 0} room(s)
          </div>
        </div>

        <div className="rounded-2xl bg-[#16161d] border border-white/10 p-4">
          <div className="flex items-center gap-2 text-xs text-[#9c9ba8]">
            <UsersThree size={15} weight="bold" className="text-sky-400" />
            Rooms in SQLite
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono">
            {data?.counts.total ?? 0}
          </div>
          <div className="text-xs text-[#9c9ba8] mt-0.5">
            {data?.counts.playing ?? 0} playing · {data?.counts.waiting ?? 0}{" "}
            waiting · {data?.counts.finished ?? 0} done
          </div>
        </div>

        <div className="rounded-2xl bg-[#16161d] border border-white/10 p-4">
          <div className="flex items-center gap-2 text-xs text-[#9c9ba8]">
            <Clock size={15} weight="bold" className="text-amber-400" />
            Server Uptime
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono">
            {data ? formatUptime(data.uptimeSec) : "—"}
          </div>
          <div className="text-xs text-[#9c9ba8] mt-0.5 font-mono">
            {data ? `${data.nodeVersion} · ${data.platform}` : "Node runtime"}
          </div>
        </div>

        <div className="rounded-2xl bg-[#16161d] border border-white/10 p-4">
          <div className="flex items-center gap-2 text-xs text-[#9c9ba8]">
            <Pulse size={15} weight="bold" className="text-violet-400" />
            Memory (RSS / Heap)
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono">
            {data ? `${data.memoryMb.rss} MB` : "—"}
          </div>
          <div className="text-xs text-[#9c9ba8] mt-0.5">
            {data
              ? `${data.memoryMb.heapUsed} / ${data.memoryMb.heapTotal} MB heap`
              : ""}
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav
        aria-label="Super Admin sections"
        className="flex flex-wrap gap-2 border-b border-white/10 pb-3"
      >
        {(
          [
            ["rooms", "Live Rooms", UsersThree],
            ["tournaments", "Tournaments", Trophy],
            ["controls", "Broadcast & Maintenance", Megaphone],
            ["keepalive", "24/7 Keep-Alive", Heartbeat],
            ["database", "Database & Audit Log", Database],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              tab === id
                ? "bg-[#17D674] text-[#071a0e] border-[#17D674]"
                : "bg-[#16161d] text-[#c7c6d1] border-white/10 hover:bg-white/5"
            }`}
          >
            <Icon size={15} weight="bold" />
            {label}
          </button>
        ))}
      </nav>

      {/* TAB 1: LIVE ROOMS & MODERATION */}
      {tab === "rooms" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "playing", "waiting", "finished"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition cursor-pointer ${
                      statusFilter === st
                        ? "bg-[#17D674] text-[#071a0e] border-[#17D674]"
                        : "bg-white/5 text-[#c7c6d1] border-white/10 hover:bg-white/10"
                    }`}
                  >
                    {st}
                  </button>
                ),
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by code or player…"
                className="rounded-lg bg-[#121218] border border-white/15 px-3 py-1.5 text-xs text-[#f6f6f9] outline-none focus:border-emerald-400 w-48"
              />
              <button
                type="button"
                onClick={() => setShowCreateRoom((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 cursor-pointer"
              >
                <Plus size={14} weight="bold" />
                Create room
              </button>
              <button
                type="button"
                onClick={() => void handlePurgeFinished()}
                disabled={busyKey === "purge" || !data?.counts.finished}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 border border-amber-400/25 text-amber-200 cursor-pointer"
              >
                <Broom size={14} weight="bold" />
                Purge finished ({data?.counts.finished ?? 0})
              </button>
            </div>
          </div>

          {showCreateRoom && (
            <form
              onSubmit={handleCreateAdminRoom}
              className="rounded-2xl bg-[#16161d] border border-emerald-400/30 p-4 flex flex-wrap items-end gap-3"
            >
              <label className="space-y-1">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Host name
                </span>
                <input
                  type="text"
                  maxLength={20}
                  value={newRoomHost}
                  onChange={(e) => setNewRoomHost(e.target.value)}
                  className="rounded-lg bg-[#0e0e13] border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400 w-36"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Time control
                </span>
                <select
                  value={newRoomTc}
                  onChange={(e) => setNewRoomTc(e.target.value)}
                  className="rounded-lg bg-[#0e0e13] border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                >
                  <option value="60:0:1 + 0">1 + 0 (Bullet)</option>
                  <option value="180:2:3 + 2">3 + 2 (Blitz)</option>
                  <option value="300:0:5 + 0">5 + 0 (Blitz)</option>
                  <option value="600:0:10 + 0">10 + 0 (Rapid)</option>
                  <option value="900:10:15 + 10">15 + 10 (Classical)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Host side
                </span>
                <select
                  value={newRoomSide}
                  onChange={(e) =>
                    setNewRoomSide(
                      e.target.value as "random" | "white" | "black",
                    )
                  }
                  className="rounded-lg bg-[#0e0e13] border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                >
                  <option value="random">Random</option>
                  <option value="white">White</option>
                  <option value="black">Black</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={busyKey === "createRoom"}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#17D674] text-[#071a0e] hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                Create &amp; copy link
              </button>
              <button
                type="button"
                onClick={() => setShowCreateRoom(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#9c9ba8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {filteredRooms.length === 0 ? (
              <div className="rounded-2xl bg-[#16161d] border border-white/10 p-8 text-center text-sm text-[#9c9ba8]">
                No rooms match the current filter.
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isExpandedPgn = expandedPgn === room.code;
                const isExpandedMod = expandedMod === room.code;
                const isExpandedChat = expandedChat?.code === room.code;
                const statusTone =
                  room.status === "playing"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                    : room.status === "waiting"
                      ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                      : "bg-white/10 text-[#c7c6d1] border-white/15";

                return (
                  <article
                    key={room.code}
                    className="rounded-2xl bg-[#16161d] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm tracking-wider text-white">
                            {formatCode(room.code)}
                          </span>
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${statusTone}`}
                          >
                            {room.status}
                          </span>
                          <span className="text-xs text-[#9c9ba8]">
                            {room.timeControlLabel} · {room.ply} plies ·{" "}
                            {room.liveSubscribers} live
                          </span>
                          <span className="text-xs text-[#7c7b88]">
                            updated{" "}
                            {formatAge(
                              (data?.serverNow ?? Date.now()) - room.updatedAt,
                            )}
                          </span>
                        </div>
                        <div className="text-sm text-[#e6e5ee]">
                          <span className="font-semibold">
                            {room.whiteName ?? "Waiting…"}
                          </span>{" "}
                          <span className="font-mono text-xs text-[#9c9ba8]">
                            ({formatClock(room.whiteMs)})
                          </span>{" "}
                          <span className="text-[#9c9ba8]">vs</span>{" "}
                          <span className="font-semibold">
                            {room.blackName ?? "Waiting…"}
                          </span>{" "}
                          <span className="font-mono text-xs text-[#9c9ba8]">
                            ({formatClock(room.blackMs)})
                          </span>
                          {room.termination && (
                            <span className="ml-2 text-xs text-[#9c9ba8]">
                              — {room.termination}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/play/${room.code}`}
                          target="_blank"
                          prefetch={false}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10"
                        >
                          <Eye size={13} weight="bold" />
                          Spectate
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPgn(isExpandedPgn ? null : room.code)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                        >
                          <FileText size={13} weight="bold" />
                          {isExpandedPgn ? "Hide PGN" : "PGN"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleInspectChat(room.code)}
                          disabled={busyKey === `chat:${room.code}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                        >
                          <ChatCircleText size={13} weight="bold" />
                          Chat ({room.chatCount})
                        </button>
                        {room.status !== "finished" && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMod(isExpandedMod ? null : room.code)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              isExpandedMod
                                ? "bg-sky-500/20 border-sky-400/40 text-sky-200"
                                : "bg-sky-500/10 hover:bg-sky-500/20 border-sky-400/25 text-sky-200"
                            }`}
                          >
                            <SlidersHorizontal size={13} weight="bold" />
                            Moderate
                          </button>
                        )}
                        {room.status !== "finished" && (
                          <button
                            type="button"
                            disabled={busyKey === `close:${room.code}`}
                            onClick={() =>
                              void postRoomAction(
                                room.code,
                                `close:${room.code}`,
                                { action: "close" },
                                `Closed room ${formatCode(room.code)}.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-amber-200 cursor-pointer"
                          >
                            <XCircle size={13} weight="bold" />
                            Close
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === `del:${room.code}`}
                          onClick={() => void handleDeleteRoom(room.code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 border border-red-400/25 text-red-300 cursor-pointer"
                        >
                          <Trash size={13} weight="bold" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Moderation Drawer */}
                    {isExpandedMod && room.status !== "finished" && (
                      <div className="rounded-xl bg-[#0e0e13] border border-sky-400/20 p-3 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mr-1">
                          Clock:
                        </span>
                        {(
                          [
                            ["w", 30, "+30s White"],
                            ["w", 60, "+1m White"],
                            ["b", 30, "+30s Black"],
                            ["b", 60, "+1m Black"],
                          ] as const
                        ).map(([side, sec, lbl]) => (
                          <button
                            key={lbl}
                            type="button"
                            disabled={
                              busyKey === `time:${room.code}:${side}:${sec}`
                            }
                            onClick={() =>
                              void postRoomAction(
                                room.code,
                                `time:${room.code}:${side}:${sec}`,
                                { action: "addTime", side, seconds: sec },
                                `Granted ${lbl} in ${formatCode(room.code)}.`,
                              )
                            }
                            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                          >
                            {lbl}
                          </button>
                        ))}
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 ml-2 mr-1">
                          Adjudicate:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void postRoomAction(
                              room.code,
                              `settle:${room.code}:w`,
                              { action: "settle", winner: "w" },
                              `Awarded win to White in ${formatCode(room.code)}.`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 cursor-pointer"
                        >
                          <Crown size={12} weight="fill" />
                          White wins
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void postRoomAction(
                              room.code,
                              `settle:${room.code}:b`,
                              { action: "settle", winner: "b" },
                              `Awarded win to Black in ${formatCode(room.code)}.`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 cursor-pointer"
                        >
                          <Crown size={12} weight="fill" />
                          Black wins
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void postRoomAction(
                              room.code,
                              `settle:${room.code}:draw`,
                              { action: "settle", winner: "draw" },
                              `Declared draw in ${formatCode(room.code)}.`,
                            )
                          }
                          className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-[#e6e5ee] cursor-pointer"
                        >
                          Force Draw
                        </button>
                      </div>
                    )}

                    {/* Chat Inspector */}
                    {isExpandedChat && expandedChat && (
                      <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#9c9ba8]">
                          <span>
                            Room chat ({expandedChat.messages.length} messages)
                          </span>
                          {expandedChat.messages.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                void postRoomAction(
                                  room.code,
                                  `clearchat:${room.code}`,
                                  { action: "clearChat" },
                                  `Cleared chat in ${formatCode(room.code)}.`,
                                )
                              }
                              className="text-red-300 hover:underline cursor-pointer"
                            >
                              Clear chat
                            </button>
                          )}
                        </div>
                        {expandedChat.messages.length === 0 ? (
                          <p className="text-xs text-[#7c7b88] m-0">
                            No chat messages in this room.
                          </p>
                        ) : (
                          <div className="max-h-40 overflow-y-auto space-y-1.5 text-xs">
                            {expandedChat.messages.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-baseline gap-2"
                              >
                                <span className="font-mono text-[10px] text-[#7c7b88] shrink-0">
                                  {new Date(m.at).toLocaleTimeString()}
                                </span>
                                <span className="font-bold text-emerald-300 shrink-0">
                                  {m.from === "w"
                                    ? room.whiteName || "White"
                                    : room.blackName || "Black"}
                                  :
                                </span>
                                <span className="text-[#e6e5ee] break-words">
                                  {m.text}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* PGN Inspector */}
                    {isExpandedPgn && (
                      <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#9c9ba8]">
                          <span>
                            Chat: {room.chatCount} · Cached reviews:{" "}
                            {room.reviewCount}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `pgn:${room.code}`,
                                room.pgn || "",
                                "PGN",
                              )
                            }
                            className="inline-flex items-center gap-1 text-emerald-300 hover:underline cursor-pointer"
                          >
                            {copiedKey === `pgn:${room.code}` ? (
                              <Check size={13} weight="bold" />
                            ) : (
                              <Copy size={13} weight="bold" />
                            )}
                            {copiedKey === `pgn:${room.code}`
                              ? "Copied"
                              : "Copy PGN"}
                          </button>
                        </div>
                        <pre className="text-xs font-mono text-[#d4d3de] whitespace-pre-wrap break-words m-0 max-h-44 overflow-y-auto">
                          {room.pgn || "(No moves played yet)"}
                        </pre>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: TOURNAMENTS (LOBBY + KNOCKOUT BRACKET) */}
      {tab === "tournaments" && (
        <section className="space-y-4">
          <form
            onSubmit={handleCreateTournament}
            className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Trophy size={18} weight="bold" className="text-amber-400" />
              <h2 className="text-base font-bold m-0">
                Create Knockout Tournament Lobby
              </h2>
            </div>
            <p className="text-xs text-[#9c9ba8] m-0">
              Share one link. Players join the lobby with their name, and the
              bracket auto-allocates and starts the moment slots fill.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1 flex-1 min-w-[180px]">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Tournament name
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={trnName}
                  onChange={(e) => setTrnName(e.target.value)}
                  className="w-full rounded-xl bg-[#0e0e13] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Bracket size
                </span>
                <select
                  value={trnSize}
                  onChange={(e) =>
                    setTrnSize(Number(e.target.value) as 4 | 8 | 16)
                  }
                  className="rounded-xl bg-[#0e0e13] border border-white/15 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value={4}>4 Players (Semis → Final)</option>
                  <option value={8}>8 Players (QF → SF → Final)</option>
                  <option value={16}>16 Players (R16 → Final)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-[#9c9ba8]">
                  Time control
                </span>
                <select
                  value={trnTc}
                  onChange={(e) => setTrnTc(e.target.value)}
                  className="rounded-xl bg-[#0e0e13] border border-white/15 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="60:0:1 + 0">1 + 0 (Bullet)</option>
                  <option value="180:2:3 + 2">3 + 2 (Blitz)</option>
                  <option value="300:0:5 + 0">5 + 0 (Blitz)</option>
                  <option value="600:0:10 + 0">10 + 0 (Rapid)</option>
                  <option value="900:10:15 + 10">15 + 10 (Classical)</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#c7c6d1] pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trnAutoStart}
                  onChange={(e) => setTrnAutoStart(e.target.checked)}
                />
                Auto-start when full
              </label>
              <button
                type="submit"
                disabled={busyKey === "createTrn"}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#17D674] text-[#071a0e] hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                <Plus size={14} weight="bold" />
                Create &amp; copy join link
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {!(data?.tournaments ?? []).length ? (
              <div className="rounded-2xl bg-[#16161d] border border-white/10 p-8 text-center text-sm text-[#9c9ba8]">
                No tournaments yet. Create one above to generate a live bracket
                lobby.
              </div>
            ) : (
              (data?.tournaments ?? []).map((t) => {
                const drawMatches = t.rounds.flatMap((r) =>
                  r.matches
                    .filter((m) => m.status === "draw_tiebreak")
                    .map((m) => ({ roundLabel: r.label, match: m })),
                );
                const joinUrl = origin
                  ? `${origin}/tournament/${t.code}`
                  : `/tournament/${t.code}`;

                return (
                  <article
                    key={t.code}
                    className="rounded-2xl bg-[#16161d] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-white">
                            {formatCode(t.code)}
                          </span>
                          <span className="font-bold text-sm text-[#f6f6f9]">
                            {t.name}
                          </span>
                          <span
                            className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                              t.status === "active"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                : t.status === "completed"
                                  ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                                  : "bg-sky-500/15 text-sky-300 border-sky-400/30"
                            }`}
                          >
                            {t.status === "lobby"
                              ? `Lobby ${t.players.length}/${t.size}`
                              : t.status === "completed"
                                ? `Champion: ${t.championName ?? "—"}`
                                : "Live Bracket"}
                          </span>
                        </div>
                        <div className="text-xs text-[#9c9ba8]">
                          {t.size}-Player Knockout · {t.timeControlLabel} ·{" "}
                          {t.players.length} joined
                          {t.players.length > 0 &&
                            ` (${t.players.map((p) => p.name).join(", ")})`}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/tournament/${t.code}`}
                          target="_blank"
                          prefetch={false}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#17D674] text-[#071a0e]"
                        >
                          <Trophy size={13} weight="bold" />
                          Open Bracket
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              `trn:${t.code}`,
                              joinUrl,
                              `tournament ${formatCode(t.code)}`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                        >
                          {copiedKey === `trn:${t.code}` ? (
                            <Check size={13} weight="bold" />
                          ) : (
                            <Copy size={13} weight="bold" />
                          )}
                          Copy Link
                        </button>
                        {t.status === "lobby" && t.players.length >= 2 && (
                          <button
                            type="button"
                            disabled={busyKey === `startTrn:${t.code}`}
                            onClick={() =>
                              void postTournamentAction(
                                t.code,
                                `startTrn:${t.code}`,
                                { action: "start" },
                                `Started tournament ${formatCode(t.code)}!`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 cursor-pointer"
                          >
                            <PlayCircle size={13} weight="bold" />
                            Start Now
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === `delTrn:${t.code}`}
                          onClick={() => void handleDeleteTournament(t.code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 border border-red-400/25 text-red-300 cursor-pointer"
                        >
                          <Trash size={13} weight="bold" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {drawMatches.length > 0 && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-2">
                        <div className="text-xs font-bold text-amber-200">
                          Draw Tiebreak Required
                        </div>
                        {drawMatches.map(({ roundLabel, match }) => (
                          <div
                            key={match.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span>
                              {roundLabel} ({match.id}):{" "}
                              <strong>{match.whiteName}</strong> vs{" "}
                              <strong>{match.blackName}</strong> ended in a draw
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void postTournamentAction(
                                    t.code,
                                    `tb:${t.code}:${match.id}`,
                                    { action: "tiebreak", matchId: match.id },
                                    `Spawned tiebreak room for ${match.id}.`,
                                  )
                                }
                                className="px-2.5 py-1 rounded-md font-bold bg-amber-400 text-[#1b1200] cursor-pointer"
                              >
                                Launch Tiebreak
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void postTournamentAction(
                                    t.code,
                                    `aw:${t.code}:${match.id}:w`,
                                    {
                                      action: "award",
                                      matchId: match.id,
                                      side: "w",
                                    },
                                    `Awarded ${match.id} to ${match.whiteName}.`,
                                  )
                                }
                                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 cursor-pointer"
                              >
                                Advance {match.whiteName}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void postTournamentAction(
                                    t.code,
                                    `aw:${t.code}:${match.id}:b`,
                                    {
                                      action: "award",
                                      matchId: match.id,
                                      side: "b",
                                    },
                                    `Awarded ${match.id} to ${match.blackName}.`,
                                  )
                                }
                                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 cursor-pointer"
                              >
                                Advance {match.blackName}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: BROADCAST & MAINTENANCE */}
      {tab === "controls" && (
        <section className="grid md:grid-cols-2 gap-4">
          {/* Global Announcement Banner */}
          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone size={18} weight="bold" className="text-emerald-400" />
                <h2 className="text-base font-bold m-0">
                  Global Announcement Banner
                </h2>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  data?.announcement
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                    : "bg-white/5 text-[#9c9ba8] border-white/10"
                }`}
              >
                {data?.announcement ? "Live" : "Inactive"}
              </span>
            </div>
            <p className="text-xs text-[#9c9ba8] m-0">
              Displays a dismissible top banner across ChessWink for all online
              players.
            </p>

            <textarea
              rows={3}
              maxLength={220}
              value={bannerDraft}
              onChange={(e) => setBannerDraft(e.target.value)}
              placeholder="e.g. Weekend Blitz Arena starts at 8 PM IST!"
              className="w-full rounded-xl bg-[#0e0e13] border border-white/15 p-3 text-sm text-white outline-none focus:border-emerald-400 resize-none"
            />

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9c9ba8]">Tone:</span>
              {(["emerald", "info", "warning"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBannerTone(t)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    bannerTone === t
                      ? "bg-white/15 border-white/30 text-white"
                      : "bg-white/5 border-white/10 text-[#9c9ba8]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyKey === "banner" || !bannerDraft.trim()}
                onClick={() =>
                  void postConfig(
                    "banner",
                    {
                      action: "setAnnouncement",
                      text: bannerDraft,
                      tone: bannerTone,
                    },
                    "Published global announcement.",
                  )
                }
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#17D674] text-[#071a0e] hover:brightness-105 disabled:opacity-40 cursor-pointer"
              >
                Publish banner
              </button>
              <button
                type="button"
                disabled={busyKey === "clearBanner" || !data?.announcement}
                onClick={() => {
                  setBannerDraft("");
                  void postConfig(
                    "clearBanner",
                    { action: "clearAnnouncement" },
                    "Cleared global announcement.",
                  );
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 cursor-pointer"
              >
                Clear banner
              </button>
            </div>
          </div>

          {/* Maintenance Mode */}
          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Warning size={18} weight="bold" className="text-amber-400" />
                <h2 className="text-base font-bold m-0">Maintenance Mode</h2>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  data?.maintenance.enabled
                    ? "bg-amber-500/20 text-amber-300 border-amber-400/40"
                    : "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                }`}
              >
                {data?.maintenance.enabled ? "Paused" : "Open"}
              </span>
            </div>
            <p className="text-xs text-[#9c9ba8] m-0">
              Pauses new friend room creation with your custom notice while
              allowing active matches to finish cleanly.
            </p>

            <textarea
              rows={3}
              maxLength={220}
              value={maintDraft}
              onChange={(e) => setMaintDraft(e.target.value)}
              className="w-full rounded-xl bg-[#0e0e13] border border-white/15 p-3 text-sm text-white outline-none focus:border-amber-400 resize-none"
            />

            <div className="flex flex-wrap gap-2">
              {data?.maintenance.enabled ? (
                <button
                  type="button"
                  disabled={busyKey === "maint"}
                  onClick={() =>
                    void postConfig(
                      "maint",
                      {
                        action: "setMaintenance",
                        enabled: false,
                        message: maintDraft,
                      },
                      "Maintenance mode disabled — rooms open.",
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#17D674] text-[#071a0e] cursor-pointer"
                >
                  <PlayCircle size={15} weight="bold" />
                  Resume normal operation
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === "maint"}
                  onClick={() =>
                    void postConfig(
                      "maint",
                      {
                        action: "setMaintenance",
                        enabled: true,
                        message: maintDraft,
                      },
                      "Maintenance mode enabled — new rooms paused.",
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-400 text-[#1b1200] cursor-pointer"
                >
                  <PauseCircle size={15} weight="bold" />
                  Pause new rooms
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: 24/7 KEEP-ALIVE & RENDER HEALTH */}
      {tab === "keepalive" && (
        <section className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heartbeat
                  size={18}
                  weight="bold"
                  className="text-emerald-400"
                />
                <h2 className="text-base font-bold m-0">
                  Render 24/7 Keep-Alive Monitor
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                Awake
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3">
                <div className="text-[11px] text-[#9c9ba8]">Total Pings</div>
                <div className="font-mono text-lg font-bold mt-0.5">
                  {data?.keepAlive.totalPings ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3">
                <div className="text-[11px] text-[#9c9ba8]">Last Ping</div>
                <div className="font-mono text-sm font-bold mt-1">
                  {lastPingAgeMs !== null ? formatAge(lastPingAgeMs) : "None"}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3">
                <div className="text-[11px] text-[#9c9ba8]">Last Interval</div>
                <div className="font-mono text-sm font-bold mt-1">
                  {data?.keepAlive.lastGapMs != null
                    ? `${Math.round(data.keepAlive.lastGapMs / 1000)}s`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#9c9ba8]">
                Health ping endpoint (returns HTTP 200 JSON)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-xl bg-[#0e0e13] border border-white/10 px-3 py-2 text-xs font-mono text-emerald-300">
                  {readyUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText("readyUrl", readyUrl, "URL")}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                >
                  {copiedKey === "readyUrl" ? (
                    <Check size={14} weight="bold" />
                  ) : (
                    <Copy size={14} weight="bold" />
                  )}
                  Copy
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={busyKey === "testPing"}
              onClick={() =>
                void postConfig(
                  "testPing",
                  { action: "testPing" },
                  "Recorded manual keep-alive test ping.",
                )
              }
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#17D674] text-[#071a0e] hover:brightness-105 cursor-pointer"
            >
              Send test ping
            </button>

            <div className="rounded-xl bg-[#0e0e13] border border-white/10 p-3.5 text-xs text-[#c7c6d1] space-y-1.5">
              <div className="font-bold text-white">
                How to keep Render Free awake 24/7
              </div>
              <p className="m-0 leading-relaxed">
                1. In GitHub → <strong>Settings → Secrets and variables → Actions → Variables</strong>, add{" "}
                <code className="text-emerald-300">RENDER_APP_URL</code> = your
                Render URL (e.g.{" "}
                <code className="text-emerald-300">
                  https://chesswink.onrender.com
                </code>
                ). The included 5-minute GitHub Actions workflow will ping{" "}
                <code>/api/ready</code> automatically.
              </p>
              <p className="m-0 leading-relaxed text-[#9c9ba8]">
                2. For extra reliability (zero GitHub cron jitter), also add{" "}
                <code>{readyUrl}</code> as a free 5-min HTTP monitor in{" "}
                <strong>UptimeRobot</strong> or <strong>cron-job.org</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-3">
            <h2 className="text-base font-bold m-0">Recent Health Pings</h2>
            {!data?.keepAlive.recentPings.length ? (
              <p className="text-xs text-[#9c9ba8]">
                No pings recorded since last server boot. Click &ldquo;Send test
                ping&rdquo; or wait for your 5-minute monitor.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {data.keepAlive.recentPings.map((p, idx) => (
                  <div
                    key={`${p.at}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-[#0e0e13] border border-white/5 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-emerald-300">
                      {p.source}
                    </span>
                    <span className="font-mono text-[#9c9ba8]">
                      {new Date(p.at).toLocaleTimeString()} ·{" "}
                      {formatAge((data.serverNow ?? Date.now()) - p.at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: DATABASE & AUDIT LOG */}
      {tab === "database" && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold m-0">
                  SQLite Storage &amp; Maintenance
                </h2>
                <p className="text-xs text-[#9c9ba8] m-0 mt-0.5 font-mono">
                  {data
                    ? `${formatBytes(data.dbStats.sizeBytes)} · ${data.dbStats.totalRooms} rooms · ${data.dbStats.totalChatMessages} chats · ${data.dbStats.totalReviews} reviews`
                    : "Loading…"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/admin/export"
                  download
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#17D674] text-[#071a0e] hover:brightness-105"
                >
                  <DownloadSimple size={14} weight="bold" />
                  Download JSON Backup
                </a>
                <button
                  type="button"
                  disabled={busyKey === "pruneStale"}
                  onClick={() =>
                    void postConfig(
                      "pruneStale",
                      { action: "pruneStaleWaiting", olderThanMinutes: 60 },
                      "Pruned stale waiting rooms (>60m).",
                    )
                  }
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                >
                  Prune stale waiting (&gt;1h)
                </button>
                <button
                  type="button"
                  disabled={busyKey === "vacuum"}
                  onClick={() =>
                    void postConfig(
                      "vacuum",
                      { action: "vacuum" },
                      "Compacted SQLite database (VACUUM).",
                    )
                  }
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                >
                  Vacuum SQLite
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#16161d] border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold m-0">
                Live Server &amp; Admin Audit Log
              </h2>
              <div className="flex gap-1.5">
                {(["all", "admin", "room", "security", "system"] as const).map(
                  (k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setEventFilter(k)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border cursor-pointer ${
                        eventFilter === k
                          ? "bg-white/15 border-white/30 text-white"
                          : "bg-white/5 border-white/10 text-[#9c9ba8]"
                      }`}
                    >
                      {k}
                    </button>
                  ),
                )}
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <p className="text-xs text-[#9c9ba8] m-0">
                No events recorded yet.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-96 overflow-y-auto">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-[#0e0e13] border border-white/5 px-3 py-2 text-xs"
                  >
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          ev.kind === "security"
                            ? "bg-red-500/20 text-red-300"
                            : ev.kind === "admin"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : ev.kind === "room"
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-white/10 text-[#c7c6d1]"
                        }`}
                      >
                        {ev.kind}
                      </span>
                      <span className="font-semibold text-[#f6f6f9]">
                        {ev.summary}
                      </span>
                      {ev.detail && (
                        <span className="text-[#9c9ba8] truncate">
                          — {ev.detail}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-[#7c7b88] shrink-0">
                      {new Date(ev.at).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
