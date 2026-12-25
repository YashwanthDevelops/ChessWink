import {
  adminClientIp,
  buildAdminClearCookie,
  buildAdminSetCookie,
  clearLoginFailures,
  createAdminSessionToken,
  isAdminConfigured,
  isAdminRequest,
  isLoginRateLimited,
  recordLoginFailure,
  verifyAdminPassword,
} from "@/lib/adminAuth";
import { isRecord } from "@/lib/api";
import { recordAdminEvent } from "@/lib/serverAdmin";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export function GET(req: Request) {
  return Response.json(
    {
      configured: isAdminConfigured(),
      authenticated: isAdminRequest(req),
    },
    { headers: NO_STORE },
  );
}

export async function POST(req: Request) {
  if (!isAdminConfigured()) {
    return Response.json(
      {
        error:
          "Super Admin is not configured. Set CHESSWINK_ADMIN_SECRET (min 8 chars) in your server environment.",
      },
      { status: 503, headers: NO_STORE },
    );
  }

  const ip = adminClientIp(req);
  if (isLoginRateLimited(ip)) {
    return Response.json(
      { error: "Too many failed attempts. Try again in 15 minutes." },
      { status: 429, headers: NO_STORE },
    );
  }

  const raw = await req.text().catch(() => "");
  if (raw.length > 2048) {
    return Response.json(
      { error: "Invalid request" },
      { status: 400, headers: NO_STORE },
    );
  }
  let password = "";
  try {
    const parsed: unknown = JSON.parse(raw);
    password =
      isRecord(parsed) && typeof parsed.password === "string"
        ? parsed.password
        : "";
  } catch {
    return Response.json(
      { error: "Invalid request" },
      { status: 400, headers: NO_STORE },
    );
  }

  if (!verifyAdminPassword(password)) {
    recordLoginFailure(ip);
    recordAdminEvent("security", "Failed Super Admin login attempt", `IP: ${ip}`);
    return Response.json(
      { error: "Incorrect password" },
      { status: 401, headers: NO_STORE },
    );
  }

  clearLoginFailures(ip);
  const token = createAdminSessionToken();
  if (!token) {
    return Response.json(
      { error: "Could not create session" },
      { status: 500, headers: NO_STORE },
    );
  }

  recordAdminEvent("security", "Super Admin signed in", `IP: ${ip}`);

  return Response.json(
    { authenticated: true },
    {
      headers: {
        ...NO_STORE,
        "Set-Cookie": buildAdminSetCookie(token),
      },
    },
  );
}

export function DELETE() {
  recordAdminEvent("security", "Super Admin signed out");
  return Response.json(
    { authenticated: false },
    {
      headers: {
        ...NO_STORE,
        "Set-Cookie": buildAdminClearCookie(),
      },
    },
  );
}
