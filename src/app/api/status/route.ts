import { NextResponse } from "next/server";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import {
  getGlobalAnnouncement,
  getMaintenanceConfig,
} from "@/lib/serverAdmin";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export function GET(req: Request) {
  const headers = {
    ...corsHeaders(req),
    "Cache-Control": "no-store, max-age=0",
  };
  return NextResponse.json(
    {
      announcement: getGlobalAnnouncement(),
      maintenance: getMaintenanceConfig(),
    },
    { headers },
  );
}
