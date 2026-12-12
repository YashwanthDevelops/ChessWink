import { NextResponse } from "next/server";
import {
  applyRoomAction,
  applyRoomMove,
  getRoom,
  joinRoom,
  toPublicSnapshot,
} from "@/lib/roomStore";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const room = getRoom(code);
  if (!room) {
    return NextResponse.json(
      { error: "Match room not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ room: toPublicSnapshot(room) });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  try {
    const body = await req.json();

    if (body.type === "join") {
      const res = joinRoom(code, String(body.name ?? "Friend"), body.seatToken);
      if (!res) {
        return NextResponse.json(
          { error: "Match room not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(res);
    }

    if (body.type === "move") {
      const res = applyRoomMove({
        code,
        seatToken: String(body.seatToken ?? ""),
        from: body.from,
        to: body.to,
        promotion: body.promotion,
        clientRttMs:
          typeof body.clientRttMs === "number" ? body.clientRttMs : undefined,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    if (body.type === "action") {
      const res = applyRoomAction({
        code,
        seatToken: String(body.seatToken ?? ""),
        action: body.action,
        emote: typeof body.emote === "string" ? body.emote : undefined,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    return NextResponse.json(
      { error: "Unknown request type" },
      { status: 400 },
    );
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
