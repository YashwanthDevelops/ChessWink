import { isAdminRequest } from "@/lib/adminAuth";
import {
  adminPruneStaleWaitingRooms,
  adminVacuumDatabase,
} from "@/lib/roomStore";
import {
  recordAdminEvent,
  recordReadyPing,
  setGlobalAnnouncement,
  setMaintenanceConfig,
  type AnnouncementTone,
} from "@/lib/serverAdmin";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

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
  if (!body || typeof body !== "object") {
    return Response.json(
      { error: "Invalid request" },
      { status: 400, headers: NO_STORE },
    );
  }

  const action = String(body.action ?? "");

  if (action === "setAnnouncement") {
    const text = typeof body.text === "string" ? body.text : "";
    const tone = (
      body.tone === "warning" || body.tone === "info" ? body.tone : "emerald"
    ) as AnnouncementTone;
    const announcement = setGlobalAnnouncement(text, tone);
    return Response.json({ announcement }, { headers: NO_STORE });
  }

  if (action === "clearAnnouncement") {
    setGlobalAnnouncement("");
    return Response.json({ announcement: null }, { headers: NO_STORE });
  }

  if (action === "setMaintenance") {
    const enabled = Boolean(body.enabled);
    const message =
      typeof body.message === "string" ? body.message : undefined;
    const maintenance = setMaintenanceConfig(enabled, message);
    return Response.json({ maintenance }, { headers: NO_STORE });
  }

  if (action === "pruneStaleWaiting") {
    const mins =
      typeof body.olderThanMinutes === "number" &&
      Number.isFinite(body.olderThanMinutes)
        ? body.olderThanMinutes
        : 60;
    const pruned = adminPruneStaleWaitingRooms(mins);
    recordAdminEvent(
      "admin",
      `Pruned ${pruned} stale waiting room(s)`,
      `Older than ${mins}m`,
    );
    return Response.json({ pruned }, { headers: NO_STORE });
  }

  if (action === "vacuum") {
    adminVacuumDatabase();
    recordAdminEvent("admin", "Ran SQLite VACUUM");
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  if (action === "testPing") {
    recordReadyPing("Admin Manual Test");
    recordAdminEvent("system", "Triggered manual keep-alive ping");
    return Response.json({ ok: true, at: Date.now() }, { headers: NO_STORE });
  }

  return Response.json(
    { error: "Unknown config action" },
    { status: 400, headers: NO_STORE },
  );
}
