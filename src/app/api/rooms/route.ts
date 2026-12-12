import { NextResponse } from "next/server";
import { createRoom } from "@/lib/roomStore";

export async function POST(req: Request) {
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
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
