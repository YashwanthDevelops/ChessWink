import { NextResponse } from "next/server";
import { classifyPingSource, recordReadyPing } from "@/lib/serverAdmin";

const headers = {
  "Cache-Control": "no-store, max-age=0",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Max-Age": "0",
};

export const dynamic = "force-dynamic";

/** Lightweight JSON readiness signal that the app process is awake and can serve requests. */
export function GET(req: Request) {
  const ua = req.headers.get("user-agent");
  recordReadyPing(classifyPingSource(ua));
  return NextResponse.json({ ready: true }, { headers });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
