import { isAdminRequest } from "@/lib/adminAuth";
import {
  createTournament,
  listTournaments,
  type TournamentSize,
} from "@/lib/tournamentStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  return Response.json(
    { tournaments: listTournaments() },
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
  if (!body) {
    return Response.json(
      { error: "Invalid request" },
      { status: 400, headers: NO_STORE },
    );
  }

  const rawSize = Number(body.size ?? 4);
  const size: TournamentSize = rawSize === 16 ? 16 : rawSize === 8 ? 8 : 4;
  const whiteBaseSec = Number(body.whiteBaseSec ?? 180);
  const incSec = Number(body.incSec ?? 2);
  const timeControlLabel =
    typeof body.timeControlLabel === "string" && body.timeControlLabel.trim()
      ? body.timeControlLabel
      : `${Math.round(whiteBaseSec / 60)} + ${incSec}`;
  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name
      : "ChessWink Knockout";

  const tournament = createTournament({
    name,
    size,
    whiteBaseSec,
    incSec,
    timeControlLabel,
    autoStart: body.autoStart !== false,
  });

  return Response.json({ tournament }, { status: 201, headers: NO_STORE });
}
