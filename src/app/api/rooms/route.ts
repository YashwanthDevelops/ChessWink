import { NextResponse } from "next/server";
import { createRoom } from "@/lib/roomStore";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import { getMaintenanceConfig, recordAdminEvent } from "@/lib/serverAdmin";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 15;
const MAX_BODY_BYTES = 8_192;
const buckets = new Map<string, number[]>();

function clientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rightmost = parts.at(-1);
    if (rightmost) return rightmost;
  }
  return "local";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = buckets.get(ip) ?? [];
  const fresh = prev.filter((ts) => now - ts < WINDOW_MS);
  if (fresh.length >= MAX_PER_WINDOW) {
    buckets.set(ip, fresh);
    return true;
  }
  fresh.push(now);
  buckets.set(ip, fresh);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((ts) => now - ts >= WINDOW_MS)) buckets.delete(k);
    }
  }
  return false;
}

function parseClockSec(value: unknown, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string" && value.trim() === "") return Number.NaN;
  return Number(value);
}

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function POST(req: Request) {
  const headers = corsHeaders(req);
  const maintenance = getMaintenanceConfig();
  if (maintenance.enabled) {
    return NextResponse.json(
      { error: maintenance.message },
      { status: 503, headers },
    );
  }
  if (isRateLimited(clientIp(req))) {
    return NextResponse.json(
      { error: "Too many matches created. Please wait a minute." },
      { status: 429, headers },
    );
  }

  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request too large" },
        { status: 413, headers },
      );
    }
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request" },
        { status: 400, headers },
      );
    }
    const whiteBaseSec = parseClockSec(body.whiteBaseSec, 180);
    const blackBaseSec = parseClockSec(body.blackBaseSec, whiteBaseSec);
    const incSec = parseClockSec(body.incSec, 2);
    const created = createRoom({
      creatorName: String(body.creatorName ?? "Player 1"),
      side:
        body.side === "white" || body.side === "black" ? body.side : "random",
      whiteBaseSec,
      blackBaseSec,
      incSec,
      timeControlLabel: String(body.timeControlLabel ?? "3 + 2"),
    });
    recordAdminEvent(
      "room",
      `Room ${created.room.code} created`,
      `${String(body.creatorName ?? "Player 1").slice(0, 20)} · ${created.room.timeControlLabel}`,
    );
    return NextResponse.json(created, { status: 201, headers });
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers },
    );
  }
}
