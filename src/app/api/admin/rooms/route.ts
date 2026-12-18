import { isAdminRequest } from "@/lib/adminAuth";
import {
  adminPurgeFinishedRooms,
  getLiveStreamStats,
  listAllRooms,
} from "@/lib/roomStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const rooms = listAllRooms();
  const streams = getLiveStreamStats();
  const mem = process.memoryUsage();
  const counts = {
    total: rooms.length,
    playing: rooms.filter((r) => r.status === "playing").length,
    waiting: rooms.filter((r) => r.status === "waiting").length,
    finished: rooms.filter((r) => r.status === "finished").length,
  };

  return Response.json(
    {
      serverNow: Date.now(),
      uptimeSec: Math.floor(process.uptime()),
      memoryMb: {
        rss: Math.round(mem.rss / 1048576),
        heapUsed: Math.round(mem.heapUsed / 1048576),
      },
      streams,
      counts,
      rooms,
    },
    { headers: NO_STORE },
  );
}

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const body = (await req.json().catch(() => null)) as {
    action?: unknown;
  } | null;
  if (body?.action === "purgeFinished") {
    const purged = adminPurgeFinishedRooms();
    return Response.json({ purged }, { headers: NO_STORE });
  }
  return Response.json(
    { error: "Unknown admin action" },
    { status: 400, headers: NO_STORE },
  );
}
