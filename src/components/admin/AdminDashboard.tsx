"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowsClockwise,
  Check,
  Copy,
  Eye,
  LockSimple,
  Prohibit,
  ShieldCheck,
  SignOut,
  Trash,
  Broom,
} from "@phosphor-icons/react";
import type { AdminRoomSummary } from "@/lib/roomStore";

interface AdminPayload {
  serverNow: number;
  uptimeSec: number;
  memoryMb: { rss: number; heapUsed: number };
  streams: { activeRooms: number; activeListeners: number };
  counts: { total: number; playing: number; waiting: number; finished: number };
  rooms: AdminRoomSummary[];
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatAge(updatedAt: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - updatedAt) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function AdminDashboard() {
  const [authState, setAuthState] = useState<
    "checking" | "unconfigured" | "locked" | "authenticated"
  >("checking");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filterStatus, setFilterStatus] = useState<
    "all" | "playing" | "waiting" | "finished"
  >("all");
  const [query, setQuery] = useState("");
  const [expandedPgn, setExpandedPgn] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/rooms", { cache: "no-store" });
      if (res.status === 401) {
        setAuthState("locked");
        setData(null);
        return;
      }
      if (!res.ok) throw new Error("Failed to load admin data");
      const json = (await res.json()) as AdminPayload;
      setData(json);
    } catch {
      setNotice("Could not refresh dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { configured?: boolean; authenticated?: boolean }) => {
        if (!j.configured) setAuthState("unconfigured");
        else if (j.authenticated) setAuthState("authenticated");
        else setAuthState("locked");
      })
      .catch(() => setAuthState("locked"));
  }, []);

  useEffect(() => {
    if (authState !== "authenticated") return;
    void fetchDashboard();
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void fetchDashboard();
    }, 5000);
    return () => window.clearInterval(id);
  }, [authState, autoRefresh, fetchDashboard]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(j.error || "Sign in failed");
        return;
      }
      setPassword("");
      setAuthState("authenticated");
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setData(null);
    setAuthState("locked");
  }

  async function closeRoom(code: string) {
    setBusyCode(code);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      if (res.ok) {
        setNotice(`Closed room ${code}.`);
        await fetchDashboard();
      }
    } finally {
      setBusyCode(null);
    }
  }

  async function deleteRoom(code: string) {
    setBusyCode(code);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/rooms/${encodeURIComponent(code)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setNotice(`Deleted room ${code}.`);
        await fetchDashboard();
      }
    } finally {
      setBusyCode(null);
    }
  }

  async function purgeFinished() {
    setBusyCode("__purge__");
    setNotice("");
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "purgeFinished" }),
      });
      if (res.ok) {
        const j = (await res.json()) as { purged?: number };
        setNotice(`Purged ${j.purged ?? 0} finished room(s).`);
        await fetchDashboard();
      }
    } finally {
      setBusyCode(null);
    }
  }

  const filteredRooms = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.rooms.filter((r) => {
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        (r.whiteName ?? "").toLowerCase().includes(q) ||
        (r.blackName ?? "").toLowerCase().includes(q) ||
        r.timeControlLabel.toLowerCase().includes(q)
      );
    });
  }, [data, filterStatus, query]);

  if (authState === "checking") {
    return (
      <div className="loading">
        <p>Checking admin session…</p>
      </div>
    );
  }

  if (authState !== "authenticated") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6">
        <div className="panel w-full max-w-[400px] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-extrabold text-lg">
              <ShieldCheck size={22} weight="fill" color="#6741FF" />
              Super Admin
            </span>
            <Link href="/" className="quiet text-xs">
              <ArrowLeft /> Home
            </Link>
          </div>
          {authState === "unconfigured" ? (
            <div className="info-strip">
              <strong>
                <LockSimple weight="fill" color="#f7c948" />
                Password not configured
              </strong>
              <p>
                Set the environment variable{" "}
                <code>CHESSWINK_ADMIN_SECRET</code> (at least 8 characters) in
                Render or <code>.env.local</code>, then restart the server.
              </p>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="flex flex-col gap-3">
              <p className="muted m-0">
                Enter your owner password to access live server metrics and room
                moderation.
              </p>
              <label className="field">
                Admin password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) setAuthError("");
                  }}
                  placeholder="Enter CHESSWINK_ADMIN_SECRET"
                  autoFocus
                />
              </label>
              {authError && (
                <p role="alert" className="form-error m-0">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                className="primary w-full mt-1"
                disabled={submitting || !password.trim()}
              >
                <LockSimple weight="bold" />
                {submitting ? "Signing in…" : "Unlock Super Admin"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="wrap max-w-[1100px] mx-auto py-6 px-4 flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="icon" aria-label="Back to ChessWink">
            <ArrowLeft />
          </Link>
          <div>
            <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold">
              <ShieldCheck size={24} weight="fill" color="#23D77B" />
              Super Admin
            </h1>
            <p className="muted m-0 text-xs">
              Live server monitor &amp; friend-room moderation
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="sub"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            Auto-refresh: {autoRefresh ? "5s" : "Off"}
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Refresh now"
            disabled={loading}
            onClick={() => void fetchDashboard()}
          >
            <ArrowsClockwise />
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => void handleLogout()}
          >
            <SignOut />
            Sign out
          </button>
        </div>
      </header>

      {/* Live Metrics */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="panel !p-4">
          <small className="muted block text-xs">Live SSE Streams</small>
          <strong className="font-mono text-2xl font-extrabold text-[#23D77B]">
            {data?.streams.activeListeners ?? 0}
          </strong>
          <small className="muted block text-xs mt-1">
            across {data?.streams.activeRooms ?? 0} room(s)
          </small>
        </div>
        <div className="panel !p-4">
          <small className="muted block text-xs">Rooms in SQLite</small>
          <strong className="font-mono text-2xl font-extrabold">
            {data?.counts.total ?? 0}
          </strong>
          <small className="muted block text-xs mt-1">
            {data?.counts.playing ?? 0} playing · {data?.counts.waiting ?? 0}{" "}
            waiting · {data?.counts.finished ?? 0} done
          </small>
        </div>
        <div className="panel !p-4">
          <small className="muted block text-xs">Server Uptime</small>
          <strong className="font-mono text-2xl font-extrabold">
            {data ? formatUptime(data.uptimeSec) : "—"}
          </strong>
          <small className="muted block text-xs mt-1">Node.js process</small>
        </div>
        <div className="panel !p-4">
          <small className="muted block text-xs">Memory (RSS / Heap)</small>
          <strong className="font-mono text-2xl font-extrabold">
            {data ? `${data.memoryMb.rss} MB` : "—"}
          </strong>
          <small className="muted block text-xs mt-1">
            {data ? `${data.memoryMb.heapUsed} MB heap used` : "—"}
          </small>
        </div>
      </section>

      {/* Filter & Bulk Moderation Bar */}
      <section className="panel !p-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Filter rooms by code or player"
          placeholder="Search code or player name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-[200px] bg-[#161618] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white"
        />
        <div className="segments" role="group" aria-label="Room status filter">
          {(["all", "playing", "waiting", "finished"] as const).map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={filterStatus === st}
              onClick={() => setFilterStatus(st)}
            >
              {st[0].toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="sub"
          disabled={busyCode === "__purge__" || !(data?.counts.finished ?? 0)}
          onClick={() => void purgeFinished()}
        >
          <Broom />
          Purge finished ({data?.counts.finished ?? 0})
        </button>
      </section>

      {notice && (
        <p role="status" className="muted m-0 text-sm text-[#c5baff]">
          {notice}
        </p>
      )}

      {/* Room List */}
      <section className="flex flex-col gap-3">
        {!filteredRooms.length ? (
          <div className="panel empty">
            <h2>No rooms match this filter</h2>
            <p className="muted">
              Active and recent friend matches will appear here in real time.
            </p>
          </div>
        ) : (
          filteredRooms.map((r) => (
            <article
              key={r.code}
              className="panel !p-4 flex flex-col gap-3 border border-white/10"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="font-mono font-extrabold text-base px-2.5 py-1 rounded-lg bg-[#161618] border border-white/10">
                    {r.code.slice(0, 3)}–{r.code.slice(3)}
                  </span>
                  <span
                    className="text-xs font-bold uppercase px-2.5 py-1 rounded-full"
                    style={{
                      background:
                        r.status === "playing"
                          ? "rgba(35, 215, 123, 0.16)"
                          : r.status === "waiting"
                            ? "rgba(247, 201, 72, 0.16)"
                            : "rgba(255, 255, 255, 0.08)",
                      color:
                        r.status === "playing"
                          ? "#23D77B"
                          : r.status === "waiting"
                            ? "#F7C948"
                            : "#b8b7c6",
                    }}
                  >
                    {r.status}
                  </span>
                  <strong className="text-sm truncate">
                    {r.whiteName || "Open"} vs {r.blackName || "Open"}
                  </strong>
                  <span className="muted text-xs font-mono">
                    {r.timeControlLabel} · {r.ply} plies · {r.liveSubscribers}{" "}
                    live · {r.chatCount} chat · {r.reviewCount} review(s) ·{" "}
                    {data ? formatAge(r.updatedAt, data.serverNow) : ""}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/play/${r.code}`}
                    target="_blank"
                    className="sub !min-h-[36px] !px-3 text-xs"
                  >
                    <Eye />
                    Spectate
                  </Link>
                  {r.pgn && (
                    <button
                      type="button"
                      className="sub !min-h-[36px] !px-3 text-xs"
                      onClick={() =>
                        setExpandedPgn((cur) =>
                          cur === r.code ? null : r.code,
                        )
                      }
                    >
                      {expandedPgn === r.code ? "Hide PGN" : "PGN"}
                    </button>
                  )}
                  {r.status !== "finished" && (
                    <button
                      type="button"
                      className="sub !min-h-[36px] !px-3 text-xs"
                      disabled={busyCode === r.code}
                      onClick={() => void closeRoom(r.code)}
                    >
                      <Prohibit />
                      Close
                    </button>
                  )}
                  <button
                    type="button"
                    className="quiet !min-h-[36px] !px-3 text-xs text-[#ff8a8a]"
                    disabled={busyCode === r.code}
                    onClick={() => void deleteRoom(r.code)}
                  >
                    <Trash />
                    Delete
                  </button>
                </div>
              </div>

              {r.termination && (
                <small className="muted text-xs">
                  Result:{" "}
                  {r.winner === "draw"
                    ? "Draw"
                    : r.winner === "w"
                      ? "White won"
                      : r.winner === "b"
                        ? "Black won"
                        : "—"}{" "}
                  · {r.termination}
                </small>
              )}

              {expandedPgn === r.code && r.pgn && (
                <div className="bg-[#151519] rounded-xl p-3 border border-white/10 flex flex-col gap-2">
                  <pre className="m-0 font-mono text-xs whitespace-pre-wrap text-[#dcdbe8] overflow-x-auto">
                    {r.pgn}
                  </pre>
                  <button
                    type="button"
                    className="sub self-start !min-h-[32px] !px-3 text-xs"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(r.pgn);
                        setCopiedCode(r.code);
                        setTimeout(() => setCopiedCode(null), 1500);
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    {copiedCode === r.code ? <Check /> : <Copy />}
                    {copiedCode === r.code ? "Copied PGN" : "Copy PGN"}
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
