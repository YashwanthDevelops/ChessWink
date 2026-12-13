import { NextResponse } from "next/server";
import { createRoom } from "@/lib/roomStore";
import { corsHeaders, corsPreflight } from "@/lib/cors";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 15;
const buckets = new Map<string, number[]>();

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

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function POST(req: Request) {
  const headers = corsHeaders(req);
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many matches created. Please wait a minute." },
      { status: 429, headers },
    );
  }

  try {
    const body = await req.json();
    const created = createRoom({
      creatorName: String(body.creatorName ?? "Player 1"),
      side:
        body.side === "white" || body.side === "black" ? body.side : "random",
      whiteBaseSec: Number(body.whiteBaseSec ?? 180),
      blackBaseSec: Number(body.blackBaseSec ?? body.whiteBaseSec ?? 180),
      incSec: Number(body.incSec ?? 2),
      timeControlLabel: String(body.timeControlLabel ?? "3 + 2"),
    });
    return NextResponse.json(created, { status: 201, headers });
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers },
    );
  }
}
