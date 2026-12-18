import { isAdminRequest } from "@/lib/adminAuth";
import {
  adminAwardTournamentMatch,
  adminDeleteTournament,
  adminStartTournament,
  adminTiebreakMatch,
} from "@/lib/tournamentStore";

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
  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (body?.action === "start") {
    const res = adminStartTournament(code);
    if (!res.ok) {
      return Response.json(
        { error: res.error },
        { status: 400, headers: NO_STORE },
      );
    }
    return Response.json({ tournament: res.tournament }, { headers: NO_STORE });
  }

  if (body?.action === "tiebreak") {
    const matchId = typeof body.matchId === "string" ? body.matchId : "";
    const res = adminTiebreakMatch(code, matchId);
    if (!res.ok) {
      return Response.json(
        { error: res.error },
        { status: 400, headers: NO_STORE },
      );
    }
    return Response.json({ tournament: res.tournament }, { headers: NO_STORE });
  }

  if (body?.action === "award") {
    const matchId = typeof body.matchId === "string" ? body.matchId : "";
    const side = body.side === "w" || body.side === "b" ? body.side : null;
    if (!side) {
      return Response.json(
        { error: "Invalid side" },
        { status: 400, headers: NO_STORE },
      );
    }
    const res = adminAwardTournamentMatch(code, matchId, side);
    if (!res.ok) {
      return Response.json(
        { error: res.error },
        { status: 400, headers: NO_STORE },
      );
    }
    return Response.json({ tournament: res.tournament }, { headers: NO_STORE });
  }

  return Response.json(
    { error: "Unknown tournament action" },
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
  const deleted = adminDeleteTournament(code);
  if (!deleted) {
    return Response.json(
      { error: "Tournament not found" },
      { status: 404, headers: NO_STORE },
    );
  }
  return Response.json({ deleted: true }, { headers: NO_STORE });
}
