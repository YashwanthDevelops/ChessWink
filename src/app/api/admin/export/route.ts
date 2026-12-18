import { isAdminRequest } from "@/lib/adminAuth";
import { adminExportRoomsBackup } from "@/lib/roomStore";
import { recordAdminEvent } from "@/lib/serverAdmin";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const backup = adminExportRoomsBackup();
  recordAdminEvent(
    "admin",
    "Downloaded JSON rooms backup",
    `${backup.rooms.length} room(s)`,
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return new Response(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="chesswink-backup-${stamp}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
