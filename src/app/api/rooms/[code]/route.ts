import { NextResponse } from "next/server";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import {
  applyRoomAction,
  applyRoomMove,
  getRoom,
  joinRoom,
  toPublicSnapshot,
} from "@/lib/roomStore";

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const headers = corsHeaders(req);
  const { code } = await context.params;
  const room = getRoom(code);
  if (!room) {
    return NextResponse.json(
      { error: "Match room not found" },
      { status: 404, headers },
    );
  }
  return NextResponse.json({ room: toPublicSnapshot(room) }, { headers });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const headers = corsHeaders(req);
  const { code } = await context.params;
  try {
    const raw = await req.text();
    if (raw.length > 8_192) {
      return NextResponse.json(
        { error: "Request too large" },
        { status: 413, headers },
      );
    }
    const body = JSON.parse(raw);

    if (body.type === "join") {
      const res = joinRoom(code, String(body.name ?? "Friend"), body.seatToken);
      if (!res) {
        return NextResponse.json(
          { error: "Match room not found" },
          { status: 404, headers },
        );
      }
      return NextResponse.json(res, { headers });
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
        return NextResponse.json(
          { error: res.error },
          { status: 400, headers },
        );
      }
      return NextResponse.json(res, { headers });
    }

    if (body.type === "action") {
      const res = applyRoomAction({
        code,
        seatToken: String(body.seatToken ?? ""),
        action: body.action,
        emote: typeof body.emote === "string" ? body.emote : undefined,
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            error: res.error,
            ...(res.retryAfterMs !== undefined
              ? { retryAfterMs: res.retryAfterMs }
              : {}),
          },
          { status: res.status ?? 400, headers },
        );
      }
      return NextResponse.json(res, { headers });
    }

    return NextResponse.json(
      { error: "Unknown request type" },
      { status: 400, headers },
    );
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400, headers });
  }
}
