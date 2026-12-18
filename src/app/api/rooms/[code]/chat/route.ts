import { getRoomChat, postRoomChat } from "@/lib/roomStore";
import { corsHeaders, corsPreflight } from "@/lib/cors";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ code: string }> };

function responseHeaders(request: Request) {
  return { "Cache-Control": "private, no-store", ...corsHeaders(request) };
}

function seatToken(request: Request) {
  return /^Bearer (\S+)$/i.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
}

function failure(request: Request, error: string, status: number) {
  return Response.json({ error }, { status, headers: responseHeaders(request) });
}

function response(request: Request, result: ReturnType<typeof getRoomChat>) {
  if (!result.ok) return failure(request, result.error, result.status);
  const { matchId, chatRevision, messages } = result;
  return Response.json(
    { matchId, chatRevision, messages },
    { headers: responseHeaders(request) },
  );
}

export function OPTIONS(request: Request) {
  return corsPreflight(request);
}

export async function GET(request: Request, { params }: RouteContext) {
  const token = seatToken(request);
  if (!token) return failure(request, "Seat token required", 401);
  const { code } = await params;
  return response(request, getRoomChat(code, token));
}

export async function POST(request: Request, { params }: RouteContext) {
  const token = seatToken(request);
  if (!token) return failure(request, "Seat token required", 401);
  const { code } = await params;
  const raw = await request.text().catch(() => null);
  if (raw === null || raw.length > 8_192) {
    return failure(request, "Invalid request body", raw === null ? 400 : 413);
  }
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return failure(request, "Invalid request body", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return failure(request, "Invalid request body", 400);
  const { matchId, clientId, text } = body as Record<string, unknown>;
  return response(
    request,
    postRoomChat({ code, seatToken: token, matchId, clientId, text }),
  );
}
