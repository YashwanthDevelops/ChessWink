import { isAdminRequest } from "@/lib/adminAuth";
import { adminDeleteRoom, adminForceCloseRoom } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

type RouteContext = { params: Promise<{ code: string }> };

export async function POST(req: Request, { params }: RouteContext) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { code } = await params;
  const body = (await req.json().catch(() => null)) as {
    action?: unknown;
  } | null;
  if (body?.action === "close") {
    const ok = adminForceCloseRoom(code);
    if (!ok) {
      return Response.json(
        { error: "Room not found" },
        { status: 404, headers: NO_STORE },
      );
    }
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
  const deleted = adminDeleteRoom(code);
  if (!deleted) {
    return Response.json(
      { error: "Room not found" },
      { status: 404, headers: NO_STORE },
    );
  }
  return Response.json({ deleted: true }, { headers: NO_STORE });
}
