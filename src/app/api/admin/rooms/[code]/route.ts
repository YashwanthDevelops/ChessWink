import { isAdminRequest } from "@/lib/adminAuth";
import {
  adminAddClockTime,
  adminClearRoomChat,
  adminDeleteRoom,
  adminForceCloseRoom,
  adminGetRoomChat,
  adminSettleRoom,
} from "@/lib/roomStore";
import { recordAdminEvent } from "@/lib/serverAdmin";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

type RouteContext = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: RouteContext) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { code } = await params;
  const chat = adminGetRoomChat(code);
  if (chat === null) {
    return Response.json(
      { error: "Room not found" },
      { status: 404, headers: NO_STORE },
    );
  }
  return Response.json({ code: code.toUpperCase(), chat }, { headers: NO_STORE });
}

export async function POST(req: Request, { params }: RouteContext) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { code } = await params;
  const upper = code.toUpperCase();
  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (body?.action === "close") {
    const ok = adminForceCloseRoom(upper);
    if (!ok) {
      return Response.json(
        { error: "Room not found" },
        { status: 404, headers: NO_STORE },
      );
    }
    recordAdminEvent("admin", `Force-closed room ${upper}`);
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  if (body?.action === "settle") {
    const winner =
      body.winner === "w" || body.winner === "b" || body.winner === "draw"
        ? body.winner
        : null;
    if (!winner) {
      return Response.json(
        { error: "Invalid winner" },
        { status: 400, headers: NO_STORE },
      );
    }
    const reason = typeof body.reason === "string" ? body.reason : undefined;
    const ok = adminSettleRoom(upper, winner, reason);
    if (!ok) {
      return Response.json(
        { error: "Room not found" },
        { status: 404, headers: NO_STORE },
      );
    }
    recordAdminEvent(
      "admin",
      `Settled room ${upper} (${winner === "draw" ? "Draw" : winner === "w" ? "White win" : "Black win"})`,
      reason,
    );
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  if (body?.action === "addTime") {
    const side = body.side === "w" || body.side === "b" ? body.side : null;
    const seconds = Number(body.seconds ?? 30);
    if (!side || !Number.isFinite(seconds)) {
      return Response.json(
        { error: "Invalid side or seconds" },
        { status: 400, headers: NO_STORE },
      );
    }
    const ok = adminAddClockTime(upper, side, seconds);
    if (!ok) {
      return Response.json(
        { error: "Room not found or already finished" },
        { status: 404, headers: NO_STORE },
      );
    }
    recordAdminEvent(
      "admin",
      `Added +${Math.round(seconds)}s to ${side === "w" ? "White" : "Black"} in ${upper}`,
    );
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  if (body?.action === "clearChat") {
    const ok = adminClearRoomChat(upper);
    if (!ok) {
      return Response.json(
        { error: "Room not found" },
        { status: 404, headers: NO_STORE },
      );
    }
    recordAdminEvent("admin", `Cleared chat in room ${upper}`);
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  return Response.json(
    { error: "Unknown room action" },
    { status: 400, headers: NO_STORE },
  );
}

export async function DELETE(req: Request, { params }: RouteContext) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { code } = await params;
  const upper = code.toUpperCase();
  const deleted = adminDeleteRoom(upper);
  if (!deleted) {
    return Response.json(
      { error: "Room not found" },
      { status: 404, headers: NO_STORE },
    );
  }
  recordAdminEvent("admin", `Deleted room ${upper}`);
  return Response.json({ deleted: true }, { headers: NO_STORE });
}
