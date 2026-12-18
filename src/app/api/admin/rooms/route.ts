import { isAdminRequest } from "@/lib/adminAuth";
import {
  adminGetDatabaseStats,
  adminPurgeFinishedRooms,
  createRoom,
  getLiveStreamStats,
  listAllRooms,
} from "@/lib/roomStore";
import {
  getAdminEvents,
  getGlobalAnnouncement,
  getKeepAliveStats,
  getMaintenanceConfig,
  recordAdminEvent,
} from "@/lib/serverAdmin";
import { listTournaments } from "@/lib/tournamentStore";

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
      nodeVersion: process.version,
      platform: process.platform,
      memoryMb: {
        rss: Math.round(mem.rss / 1048576),
        heapUsed: Math.round(mem.heapUsed / 1048576),
        heapTotal: Math.round(mem.heapTotal / 1048576),
      },
      streams,
      counts,
      dbStats: adminGetDatabaseStats(),
      keepAlive: getKeepAliveStats(),
      announcement: getGlobalAnnouncement(),
      maintenance: getMaintenanceConfig(),
      events: getAdminEvents(),
      tournaments: listTournaments(),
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
  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (body?.action === "purgeFinished") {
    const purged = adminPurgeFinishedRooms();
    recordAdminEvent("admin", `Purged ${purged} finished room(s)`);
    return Response.json({ purged }, { headers: NO_STORE });
  }
  if (body?.action === "createRoom") {
    try {
      const creatorName =
        typeof body.creatorName === "string" && body.creatorName.trim()
          ? body.creatorName.trim().slice(0, 20)
          : "Admin Host";
      const whiteBaseSec = Number(body.whiteBaseSec ?? 180);
      const blackBaseSec = Number(body.blackBaseSec ?? whiteBaseSec);
      const incSec = Number(body.incSec ?? 2);
      const timeControlLabel =
        typeof body.timeControlLabel === "string" && body.timeControlLabel.trim()
          ? body.timeControlLabel.trim().slice(0, 24)
          : `${Math.round(whiteBaseSec / 60)} + ${incSec}`;
      const side =
        body.side === "white" || body.side === "black" ? body.side : "random";
      const created = createRoom({
        creatorName,
        side,
        whiteBaseSec,
        blackBaseSec,
        incSec,
        timeControlLabel,
      });
      recordAdminEvent(
        "admin",
        `Created room ${created.room.code}`,
        `${creatorName} · ${timeControlLabel}`,
      );
      return Response.json(
        { code: created.room.code, room: created.room },
        { status: 201, headers: NO_STORE },
      );
    } catch {
      return Response.json(
        { error: "Invalid room settings" },
        { status: 400, headers: NO_STORE },
      );
    }
  }
  return Response.json(
    { error: "Unknown admin action" },
    { status: 400, headers: NO_STORE },
  );
}
