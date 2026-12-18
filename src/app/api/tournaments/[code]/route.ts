import { NextResponse } from "next/server";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import { getTournament, joinTournament } from "@/lib/tournamentStore";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ code: string }> };

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function GET(req: Request, { params }: RouteContext) {
  const headers = {
    ...corsHeaders(req),
    "Cache-Control": "no-store, max-age=0",
  };
  const { code } = await params;
  const tournament = getTournament(code);
  if (!tournament) {
    return NextResponse.json(
      { error: "Tournament not found" },
      { status: 404, headers },
    );
  }
  return NextResponse.json({ tournament }, { headers });
}

export async function POST(req: Request, { params }: RouteContext) {
  const headers = {
    ...corsHeaders(req),
    "Cache-Control": "no-store, max-age=0",
  };
  const { code } = await params;
  const body = (await req.json().catch(() => null)) as {
    name?: unknown;
    playerToken?: unknown;
  } | null;

  const res = joinTournament({
    code,
    name: typeof body?.name === "string" ? body.name : "",
    playerToken:
      typeof body?.playerToken === "string" ? body.playerToken : undefined,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers },
    );
  }

  return NextResponse.json(res, { headers });
}
