import { getRoomChat, postRoomChat } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ code: string }> };
const headers = { "Cache-Control": "private, no-store" };

function seatToken(request: Request) {
  return /^Bearer (\S+)$/i.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
}

function failure(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

function response(result: ReturnType<typeof getRoomChat>) {
  if (!result.ok) return failure(result.error, result.status);
  const { matchId, chatRevision, messages } = result;
  return Response.json({ matchId, chatRevision, messages }, { headers });
}

export async function GET(request: Request, { params }: RouteContext) {
  const token = seatToken(request);
  if (!token) return failure("Seat token required", 401);
  const { code } = await params;
  return response(getRoomChat(code, token));
}

export async function POST(request: Request, { params }: RouteContext) {
  const token = seatToken(request);
  if (!token) return failure("Seat token required", 401);
  const { code } = await params;
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body))
    return failure("Invalid request body", 400);
  const { matchId, clientId, text } = body as Record<string, unknown>;
  return response(
    postRoomChat({ code, seatToken: token, matchId, clientId, text }),
  );
}
